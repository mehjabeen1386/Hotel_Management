param([int]$Port = 8765)

$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$dataDirectory = Join-Path $root 'data'
$databasePath = Join-Path $dataDirectory 'veyra-data.json'
$script:sessions = @{}
$script:loginAttempts = @{}
$script:iterations = 210000
$script:database = $null

function New-EmptyDatabase {
    return [pscustomobject]@{ users = @() }
}

function Save-Database {
    $json = ConvertTo-Json -InputObject $script:database -Depth 40
    $temporaryPath = Join-Path $dataDirectory ("veyra-data." + [guid]::NewGuid().ToString('N') + '.tmp')
    [System.IO.File]::WriteAllText($temporaryPath, $json, (New-Object System.Text.UTF8Encoding($false)))
    if (Test-Path -LiteralPath $databasePath) {
        $backupPath = $temporaryPath + '.bak'
        [System.IO.File]::Replace($temporaryPath, $databasePath, $backupPath)
        [System.IO.File]::Delete($backupPath)
    } else {
        [System.IO.File]::Move($temporaryPath, $databasePath)
    }
}

function New-Id {
    return [guid]::NewGuid().ToString('N')
}

function New-SessionToken {
    $bytes = New-Object byte[] 32
    $generator = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $generator.GetBytes($bytes) } finally { $generator.Dispose() }
    return [Convert]::ToBase64String($bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_')
}

function Get-PasswordHash([string]$Password, [byte[]]$Salt) {
    $derive = New-Object System.Security.Cryptography.Rfc2898DeriveBytes(
        $Password, $Salt, $script:iterations, [System.Security.Cryptography.HashAlgorithmName]::SHA256
    )
    try { return [Convert]::ToBase64String($derive.GetBytes(32)) } finally { $derive.Dispose() }
}

function Test-Password([string]$Password, [string]$SaltText, [string]$HashText) {
    try {
        $salt = [Convert]::FromBase64String($SaltText)
        $expected = [Convert]::FromBase64String($HashText)
        $actual = [Convert]::FromBase64String((Get-PasswordHash $Password $salt))
        if ($actual.Length -ne $expected.Length) { return $false }
        $difference = 0
        for ($i = 0; $i -lt $actual.Length; $i++) { $difference = $difference -bor ($actual[$i] -bxor $expected[$i]) }
        return ($difference -eq 0)
    } catch { return $false }
}

function Get-RequestBody($Context) {
    $reader = New-Object System.IO.StreamReader($Context.Request.InputStream, $Context.Request.ContentEncoding)
    try {
        $text = $reader.ReadToEnd()
        if ([string]::IsNullOrWhiteSpace($text)) { return $null }
        return ConvertFrom-Json -InputObject $text
    } finally { $reader.Dispose() }
}

function Send-Json($Context, [int]$Status, $Body) {
    $Context.Response.StatusCode = $Status
    $Context.Response.ContentType = 'application/json; charset=utf-8'
    $bytes = [System.Text.Encoding]::UTF8.GetBytes((ConvertTo-Json -InputObject $Body -Depth 30 -Compress))
    $Context.Response.ContentLength64 = $bytes.Length
    $Context.Response.OutputStream.Write($bytes, 0, $bytes.Length)
    $Context.Response.Close()
}

function Send-Error($Context, [int]$Status, [string]$Message) {
    Send-Json $Context $Status @{ error = $Message }
}

function Get-CookieValue($Request, [string]$Name) {
    $cookie = $Request.Cookies[$Name]
    if ($null -eq $cookie) { return $null }
    return $cookie.Value
}

function Get-AccountFromRequest($Request) {
    $token = Get-CookieValue $Request 'veyra_session'
    if ([string]::IsNullOrWhiteSpace($token) -or -not $script:sessions.ContainsKey($token)) { return $null }
    $session = $script:sessions[$token]
    if ($session.expires -lt [DateTime]::UtcNow) {
        $script:sessions.Remove($token)
        return $null
    }
    return @($script:database.users | Where-Object { $_.id -eq $session.userId } | Select-Object -First 1)[0]
}

function Set-SessionCookie($Context, [string]$Token) {
    $Context.Response.Headers.Add('Set-Cookie', "veyra_session=$Token; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400")
}

function Get-SafeProfile($Account) {
    $currency = [string]$Account.profile.currency
    if ($currency -notmatch '^[A-Z]{3}$') { $currency = 'USD' }
    $currencyMode = [string]$Account.profile.currencyMode
    if ($currencyMode -notin @('display-only', 'convert')) { $currencyMode = 'display-only' }
    $sidebarColor = [string]$Account.profile.sidebarColor
    if ($sidebarColor -notmatch '^#[0-9A-Fa-f]{6}$') { $sidebarColor = '#183c35' }
    $themeColor = [string]$Account.profile.themeColor
    if ($themeColor -notmatch '^#[0-9A-Fa-f]{6}$') { $themeColor = '#183c35' }
    return [pscustomobject]@{
        id = $Account.id
        fullName = $Account.profile.fullName
        hotelName = $Account.profile.hotelName
        email = $Account.profile.email
        createdAt = $Account.profile.createdAt
        currency = $currency
        currencyMode = $currencyMode
        sidebarColor = $sidebarColor
        themeColor = $themeColor
    }
}

function Get-AccountData($Account) {
    return [pscustomobject]@{
        rooms = @($Account.data.rooms)
        reservations = @($Account.data.reservations)
        guests = @($Account.data.guests)
        team = @($Account.data.team)
        trash = @($Account.data.trash)
        photos = @($Account.data.photos)
    }
}

function New-SeedData {
    return [pscustomobject]@{
        rooms = @()
        reservations = @()
        guests = @()
        team = @()
        trash = @()
        photos = @()
    }
}

function Is-ValidEmail([string]$Email) {
    return ($Email.Length -le 254 -and $Email -match '^[A-Za-z0-9.!#$%&''*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$')
}

function Parse-Date([string]$Text, [ref]$Result) {
    $format = [Globalization.DateTimeStyles]::None
    return [DateTime]::TryParseExact($Text, 'yyyy-MM-dd', [Globalization.CultureInfo]::InvariantCulture, $format, $Result)
}

function Handle-Api($Context) {
    $request = $Context.Request
    $method = $request.HttpMethod
    $path = $request.Url.AbsolutePath
    $body = $null
    if ($method -in @('POST', 'PUT', 'PATCH')) {
        try { $body = Get-RequestBody $Context } catch { Send-Error $Context 400 'Please send a valid JSON request.'; return }
        if ($null -eq $body) { Send-Error $Context 400 'A request body is required.'; return }
    }

    if ($method -eq 'POST' -and $path -eq '/api/auth/register') {
        $name = [string]$body.fullName
        $hotel = [string]$body.hotelName
        $email = ([string]$body.email).Trim().ToLowerInvariant()
        $password = [string]$body.password
        if ($name.Trim().Length -lt 2 -or $name.Length -gt 80) { Send-Error $Context 400 'Enter your name (2-80 characters).'; return }
        if ($hotel.Trim().Length -lt 2 -or $hotel.Length -gt 100) { Send-Error $Context 400 'Enter your hotel name (2-100 characters).'; return }
        if (-not (Is-ValidEmail $email)) { Send-Error $Context 400 'Enter a valid email address.'; return }
        if ($password.Length -lt 12 -or $password.Length -gt 128) { Send-Error $Context 400 'Your password must be between 12 and 128 characters.'; return }
        if (@($script:database.users | Where-Object { $_.profile.email -eq $email }).Count -gt 0) {
            Send-Error $Context 409 'An account with this email already exists.'
            return
        }
        $salt = New-Object byte[] 16
        $random = [System.Security.Cryptography.RandomNumberGenerator]::Create()
        try { $random.GetBytes($salt) } finally { $random.Dispose() }
        $account = [pscustomobject]@{
            id = New-Id
            passwordSalt = [Convert]::ToBase64String($salt)
            passwordHash = Get-PasswordHash $password $salt
            profile = [pscustomobject]@{
                fullName = $name.Trim(); hotelName = $hotel.Trim(); email = $email
                createdAt = [DateTime]::UtcNow.ToString('o'); currency = 'USD'; currencyMode = 'display-only'; sidebarColor = '#183c35'; themeColor = '#183c35'
            }
            data = New-SeedData
        }
        $script:database.users = @($script:database.users) + @($account)
        Save-Database
        $token = New-SessionToken
        $script:sessions[$token] = @{ userId = $account.id; expires = [DateTime]::UtcNow.AddHours(24) }
        Set-SessionCookie $Context $token
        Send-Json $Context 201 @{ user = Get-SafeProfile $account; data = Get-AccountData $account }
        return
    }

    if ($method -eq 'POST' -and $path -eq '/api/auth/login') {
        $email = ([string]$body.email).Trim().ToLowerInvariant()
        $key = $request.RemoteEndPoint.Address.ToString() + ':' + $email
        $attempt = $script:loginAttempts[$key]
        if ($null -ne $attempt -and $attempt.count -ge 10 -and $attempt.until -gt [DateTime]::UtcNow) {
            Send-Error $Context 429 'Too many sign-in attempts. Please wait a few minutes and try again.'
            return
        }
        $account = @($script:database.users | Where-Object { $_.profile.email -eq $email } | Select-Object -First 1)[0]
        $isValid = $false
        if ($null -ne $account -and $null -ne $body.password) {
            $isValid = Test-Password ([string]$body.password) $account.passwordSalt $account.passwordHash
        }
        if (-not $isValid) {
            if ($null -eq $attempt -or $attempt.until -lt [DateTime]::UtcNow) {
                $attempt = @{ count = 0; until = [DateTime]::UtcNow.AddMinutes(10) }
            }
            $attempt.count++
            $script:loginAttempts[$key] = $attempt
            Send-Error $Context 401 'That email and password combination does not match.'
            return
        }
        $script:loginAttempts.Remove($key)
        $token = New-SessionToken
        $script:sessions[$token] = @{ userId = $account.id; expires = [DateTime]::UtcNow.AddHours(24) }
        Set-SessionCookie $Context $token
        Send-Json $Context 200 @{ user = Get-SafeProfile $account; data = Get-AccountData $account }
        return
    }

    if ($method -eq 'POST' -and $path -eq '/api/auth/logout') {
        $token = Get-CookieValue $request 'veyra_session'
        if (-not [string]::IsNullOrWhiteSpace($token)) { $script:sessions.Remove($token) }
        $Context.Response.Headers.Add('Set-Cookie', 'veyra_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0')
        Send-Json $Context 200 @{ ok = $true }
        return
    }

    if ($method -eq 'GET' -and $path -eq '/api/session') {
        $sessionAccount = Get-AccountFromRequest $request
        $profile = $null
        if ($null -ne $sessionAccount) { $profile = Get-SafeProfile $sessionAccount }
        Send-Json $Context 200 @{ user = $profile }
        return
    }

    $account = Get-AccountFromRequest $request
    if ($null -eq $account) { Send-Error $Context 401 'Please sign in to continue.'; return }

    if ($method -eq 'GET' -and $path -eq '/api/me') {
        Send-Json $Context 200 @{ user = Get-SafeProfile $account }
        return
    }
    if ($method -eq 'GET' -and $path -eq '/api/data') {
        Send-Json $Context 200 (Get-AccountData $account)
        return
    }
    if ($method -eq 'POST' -and $path -eq '/api/trash') {
        $type = [string]$body.type
        $recordId = [string]$body.id
        $collectionName = switch ($type) {
            'reservation' { 'reservations' }
            'room' { 'rooms' }
            'guest' { 'guests' }
            'team' { 'team' }
            'photo' { 'photos' }
            default { $null }
        }
        if ($null -eq $collectionName -or $recordId -notmatch '^[a-fA-F0-9]{32}$') {
            Send-Error $Context 400 'Choose a valid record to move to the recycle bin.'
            return
        }
        $records = @($account.data.$collectionName)
        $record = @($records | Where-Object { $_.id -eq $recordId } | Select-Object -First 1)[0]
        if ($null -eq $record) { Send-Error $Context 404 'That record was not found.'; return }
        if ($type -eq 'reservation' -and $record.status -eq 'Checked in') {
            Send-Error $Context 409 'A checked-in reservation cannot be moved to the recycle bin.'
            return
        }
        if ($type -eq 'room') {
            $activeReservations = @($account.data.reservations | Where-Object {
                $_.roomId -eq $record.id -and $_.status -notin @('Cancelled', 'Checked out')
            })
            if ($record.status -eq 'Occupied' -or $activeReservations.Count -gt 0) {
                Send-Error $Context 409 'A room with an active reservation cannot be moved to the recycle bin.'
                return
            }
        }
        $account.data.$collectionName = @($records | Where-Object { $_.id -ne $recordId })
        $trashedRecord = [pscustomobject]@{
            id = New-Id; type = $type; record = $record; deletedAt = [DateTime]::UtcNow.ToString('o')
        }
        $account.data.trash = @($account.data.trash) + @($trashedRecord)
        Save-Database
        Send-Json $Context 201 @{ item = $trashedRecord }
        return
    }
    if ($method -eq 'POST' -and $path -eq '/api/trash/restore') {
        $trashId = [string]$body.id
        $trashedRecord = @($account.data.trash | Where-Object { $_.id -eq $trashId } | Select-Object -First 1)[0]
        if ($null -eq $trashedRecord) { Send-Error $Context 404 'That recycle bin item was not found.'; return }
        $collectionName = switch ([string]$trashedRecord.type) {
            'reservation' { 'reservations' }
            'room' { 'rooms' }
            'guest' { 'guests' }
            'team' { 'team' }
            'photo' { 'photos' }
            default { $null }
        }
        if ($null -eq $collectionName) { Send-Error $Context 400 'That recycle bin item has an invalid record type.'; return }
        $record = $trashedRecord.record
        $records = @($account.data.$collectionName)
        if ($trashedRecord.type -eq 'room' -and @($records | Where-Object { $_.number -eq $record.number }).Count -gt 0) {
            Send-Error $Context 409 'A room with that number already exists. Rename or move it to the recycle bin before restoring.'
            return
        }
        if ($trashedRecord.type -eq 'guest' -and @($records | Where-Object { $_.email -eq $record.email }).Count -gt 0) {
            Send-Error $Context 409 'A guest with that email already exists.'
            return
        }
        if ($trashedRecord.type -eq 'team' -and @($records | Where-Object { $_.email -eq $record.email }).Count -gt 0) {
            Send-Error $Context 409 'A team member with that email already exists.'
            return
        }
        if ($trashedRecord.type -eq 'reservation') {
            $room = @($account.data.rooms | Where-Object { $_.id -eq $record.roomId } | Select-Object -First 1)[0]
            if ($null -eq $room) { Send-Error $Context 409 'Restore the reservation’s room before restoring this stay.'; return }
            foreach ($existing in $records) {
                if ($existing.roomId -eq $record.roomId -and $existing.status -notin @('Cancelled', 'Checked out') -and
                    $record.status -notin @('Cancelled', 'Checked out') -and
                    [string]$record.checkIn -lt [string]$existing.checkOut -and
                    [string]$record.checkOut -gt [string]$existing.checkIn) {
                    Send-Error $Context 409 'The room has another reservation for those dates.'
                    return
                }
            }
        }
        $account.data.$collectionName = @($records) + @($record)
        $account.data.trash = @($account.data.trash | Where-Object { $_.id -ne $trashId })
        Save-Database
        Send-Json $Context 200 @{ restored = $record }
        return
    }
    if ($method -eq 'DELETE' -and $path -match '^/api/trash/([a-fA-F0-9]{32})$') {
        $trashId = $Matches[1]
        $trashedRecord = @($account.data.trash | Where-Object { $_.id -eq $trashId } | Select-Object -First 1)[0]
        if ($null -eq $trashedRecord) { Send-Error $Context 404 'That recycle bin item was not found.'; return }
        if ($trashedRecord.type -eq 'photo') {
            $photoDirectory = Join-Path (Join-Path $dataDirectory 'photos') $account.id
            $photoPath = Join-Path $photoDirectory ($trashedRecord.record.id + '.jpg')
            if (Test-Path -LiteralPath $photoPath) { [System.IO.File]::Delete($photoPath) }
        }
        $account.data.trash = @($account.data.trash | Where-Object { $_.id -ne $trashId })
        Save-Database
        Send-Json $Context 200 @{ ok = $true }
        return
    }
    if ($method -eq 'POST' -and $path -eq '/api/photos') {
        if (@($account.data.photos).Count -ge 6) { Send-Error $Context 409 'You can add up to 6 hotel photos.'; return }
        $name = [System.IO.Path]::GetFileName(([string]$body.name).Trim())
        $base64 = [string]$body.data
        if ([string]::IsNullOrWhiteSpace($name) -or $name.Length -gt 120) {
            Send-Error $Context 400 'Give your photo a name under 120 characters.'
            return
        }
        if ($base64.Length -gt 1048576) { Send-Error $Context 413 'This photo is too large. Choose a smaller image.'; return }
        try { $imageBytes = [Convert]::FromBase64String($base64) } catch { Send-Error $Context 400 'The uploaded photo data is invalid.'; return }
        if ($imageBytes.Length -lt 4 -or $imageBytes.Length -gt 786432 -or
            $imageBytes[0] -ne 0xFF -or $imageBytes[1] -ne 0xD8 -or $imageBytes[2] -ne 0xFF) {
            Send-Error $Context 400 'Upload a JPEG photo smaller than 768 KB.'
            return
        }
        $photoId = New-Id
        $photo = [pscustomobject]@{
            id = $photoId; name = $name; mimeType = 'image/jpeg'; createdAt = [DateTime]::UtcNow.ToString('o')
        }
        $photoDirectory = Join-Path (Join-Path $dataDirectory 'photos') $account.id
        if (-not (Test-Path -LiteralPath $photoDirectory)) { New-Item -ItemType Directory -Path $photoDirectory -Force | Out-Null }
        $photoPath = Join-Path $photoDirectory ($photoId + '.jpg')
        [System.IO.File]::WriteAllBytes($photoPath, $imageBytes)
        $account.data.photos = @($account.data.photos) + @($photo)
        try { Save-Database } catch {
            $account.data.photos = @($account.data.photos | Where-Object { $_.id -ne $photoId })
            if (Test-Path -LiteralPath $photoPath) { [System.IO.File]::Delete($photoPath) }
            throw
        }
        Send-Json $Context 201 @{ photo = $photo }
        return
    }
    if ($method -eq 'GET' -and $path -match '^/api/photos/([a-fA-F0-9]{32})$') {
        $photo = @($account.data.photos | Where-Object { $_.id -eq $Matches[1] } | Select-Object -First 1)[0]
        if ($null -eq $photo) { Send-Error $Context 404 'Photo not found.'; return }
        $photoPath = Join-Path (Join-Path (Join-Path $dataDirectory 'photos') $account.id) ($photo.id + '.jpg')
        if (-not (Test-Path -LiteralPath $photoPath)) { Send-Error $Context 404 'Photo file not found.'; return }
        $imageBytes = [System.IO.File]::ReadAllBytes($photoPath)
        $Context.Response.StatusCode = 200
        $Context.Response.ContentType = 'image/jpeg'
        $Context.Response.ContentLength64 = $imageBytes.Length
        $Context.Response.OutputStream.Write($imageBytes, 0, $imageBytes.Length)
        $Context.Response.Close()
        return
    }
    if ($method -eq 'PUT' -and $path -eq '/api/profile') {
        $name = [string]$body.fullName
        $hotel = [string]$body.hotelName
        if ($name.Trim().Length -lt 2 -or $name.Length -gt 80) { Send-Error $Context 400 'Enter your name (2-80 characters).'; return }
        if ($hotel.Trim().Length -lt 2 -or $hotel.Length -gt 100) { Send-Error $Context 400 'Enter your hotel name (2-100 characters).'; return }
        $currency = ([string]$body.currency).Trim().ToUpperInvariant()
        $currencyMode = [string]$body.currencyMode
        $sidebarColor = [string]$body.sidebarColor
        $themeColor = [string]$body.themeColor
        if ([string]::IsNullOrWhiteSpace($sidebarColor)) { $sidebarColor = [string]$account.profile.sidebarColor }
        if ([string]::IsNullOrWhiteSpace($sidebarColor)) { $sidebarColor = '#183c35' }
        if ([string]::IsNullOrWhiteSpace($themeColor)) { $themeColor = [string]$account.profile.themeColor }
        if ([string]::IsNullOrWhiteSpace($themeColor)) { $themeColor = '#183c35' }
        if ($currency -notmatch '^[A-Z]{3}$') { Send-Error $Context 400 'Enter a valid three-letter currency code.'; return }
        if ($currencyMode -notin @('display-only', 'convert')) { Send-Error $Context 400 'Choose how currency changes should be handled.'; return }
        if ($sidebarColor -notmatch '^#[0-9A-Fa-f]{6}$') { Send-Error $Context 400 'Choose a valid sidebar color.'; return }
        if ($themeColor -notmatch '^#[0-9A-Fa-f]{6}$') { Send-Error $Context 400 'Choose a valid website accent color.'; return }
        $currentCurrency = [string]$account.profile.currency
        if ($currentCurrency -notmatch '^[A-Z]{3}$') { $currentCurrency = 'USD' }
        if ($currency -ne $currentCurrency -and $currencyMode -eq 'convert') {
            $exchangeRate = 0.0
            $validExchangeRate = [double]::TryParse(
                [string]$body.exchangeRate, [Globalization.NumberStyles]::Float,
                [Globalization.CultureInfo]::InvariantCulture, [ref]$exchangeRate
            )
            if (-not $validExchangeRate -or $exchangeRate -le 0 -or $exchangeRate -gt 1000000) {
                Send-Error $Context 400 'Enter a valid exchange rate greater than 0 and no more than 1,000,000.'
                return
            }
            foreach ($room in $account.data.rooms) {
                $room.rate = [Math]::Round(([double]$room.rate * $exchangeRate), 2, [MidpointRounding]::AwayFromZero)
            }
            foreach ($reservation in $account.data.reservations) {
                $reservation.total = [Math]::Round(([double]$reservation.total * $exchangeRate), 2, [MidpointRounding]::AwayFromZero)
            }
            foreach ($trashedRecord in $account.data.trash) {
                if ($trashedRecord.type -eq 'room') {
                    $trashedRecord.record.rate = [Math]::Round(([double]$trashedRecord.record.rate * $exchangeRate), 2, [MidpointRounding]::AwayFromZero)
                }
                if ($trashedRecord.type -eq 'reservation') {
                    $trashedRecord.record.total = [Math]::Round(([double]$trashedRecord.record.total * $exchangeRate), 2, [MidpointRounding]::AwayFromZero)
                }
            }
        }
        $account.profile.fullName = $name.Trim()
        $account.profile.hotelName = $hotel.Trim()
        $account.profile.currency = $currency
        $account.profile.currencyMode = $currencyMode
        $account.profile.sidebarColor = $sidebarColor
        $account.profile.themeColor = $themeColor
        Save-Database
        Send-Json $Context 200 @{ user = Get-SafeProfile $account }
        return
    }
    if ($method -eq 'POST' -and $path -eq '/api/team') {
        $name = [string]$body.name
        $role = [string]$body.role
        $email = ([string]$body.email).Trim().ToLowerInvariant()
        if ($name.Trim().Length -lt 2 -or $name.Length -gt 100) { Send-Error $Context 400 'Enter a team member name (2-100 characters).'; return }
        if ($role.Trim().Length -lt 2 -or $role.Length -gt 80) { Send-Error $Context 400 'Enter their role (2-80 characters).'; return }
        if (-not (Is-ValidEmail $email)) { Send-Error $Context 400 'Enter a valid team member email address.'; return }
        if (@($account.data.team | Where-Object { $_.email -eq $email }).Count -gt 0) { Send-Error $Context 409 'That email is already in your team directory.'; return }
        $words = $name.Trim() -split '\s+'
        $memberInitials = $words[0].Substring(0, 1)
        if ($words.Count -gt 1) { $memberInitials += $words[1].Substring(0, 1) }
        $member = [pscustomobject]@{
            id = New-Id; name = $name.Trim(); role = $role.Trim()
            email = $email; initials = $memberInitials.ToUpperInvariant()
        }
        $account.data.team = @($account.data.team) + @($member)
        Save-Database
        Send-Json $Context 201 @{ member = $member }
        return
    }
    if ($method -eq 'POST' -and $path -eq '/api/reservations') {
        $guestName = [string]$body.guestName
        $guestEmail = ([string]$body.guestEmail).Trim().ToLowerInvariant()
        $room = @($account.data.rooms | Where-Object { $_.id -eq [string]$body.roomId } | Select-Object -First 1)[0]
        $checkIn = [DateTime]::MinValue
        $checkOut = [DateTime]::MinValue
        if ($guestName.Trim().Length -lt 2 -or $guestName.Length -gt 100) { Send-Error $Context 400 'Enter the guest name.'; return }
        if (-not (Is-ValidEmail $guestEmail)) { Send-Error $Context 400 'Enter a valid guest email address.'; return }
        if ($null -eq $room) { Send-Error $Context 400 'Choose a room from your hotel.'; return }
        if (-not (Parse-Date ([string]$body.checkIn) ([ref]$checkIn)) -or -not (Parse-Date ([string]$body.checkOut) ([ref]$checkOut))) {
            Send-Error $Context 400 'Choose valid check-in and check-out dates.'
            return
        }
        if ($checkIn.Date -lt (Get-Date).Date -or $checkOut.Date -le $checkIn.Date) { Send-Error $Context 400 'Check-out must be after check-in, and check-in cannot be in the past.'; return }
        if ($room.status -eq 'Maintenance') { Send-Error $Context 409 'This room is currently under maintenance.'; return }
        foreach ($existing in $account.data.reservations) {
            if ($existing.roomId -eq $room.id -and $existing.status -ne 'Cancelled' -and $existing.status -ne 'Checked out') {
                if ($checkIn.ToString('yyyy-MM-dd') -lt $existing.checkOut -and $checkOut.ToString('yyyy-MM-dd') -gt $existing.checkIn) {
                    Send-Error $Context 409 'This room already has a reservation for those dates.'
                    return
                }
            }
        }
        $guest = @($account.data.guests | Where-Object { $_.email -eq $guestEmail } | Select-Object -First 1)[0]
        if ($null -eq $guest) {
            $guest = [pscustomobject]@{ id = New-Id; name = $guestName.Trim(); email = $guestEmail; country = ''; stays = 0 }
            $account.data.guests = @($account.data.guests) + @($guest)
        }
        $nights = ($checkOut.Date - $checkIn.Date).Days
        $reservation = [pscustomobject]@{
            id = New-Id; guestId = $guest.id; guestName = $guestName.Trim()
            guestEmail = $guestEmail; roomId = $room.id; roomNumber = $room.number
            roomType = $room.type; checkIn = $checkIn.ToString('yyyy-MM-dd')
            checkOut = $checkOut.ToString('yyyy-MM-dd'); total = [Math]::Round(([double]$room.rate * $nights), 2, [MidpointRounding]::AwayFromZero)
            status = 'Confirmed'; createdAt = [DateTime]::UtcNow.ToString('o')
        }
        $account.data.reservations = @($account.data.reservations) + @($reservation)
        Save-Database
        Send-Json $Context 201 @{ reservation = $reservation }
        return
    }

    if ($path -match '^/api/reservations/([a-fA-F0-9]{32})$' -and $method -eq 'PATCH') {
        $reservation = @($account.data.reservations | Where-Object { $_.id -eq $Matches[1] } | Select-Object -First 1)[0]
        if ($null -eq $reservation) { Send-Error $Context 404 'Reservation not found.'; return }
        $transitions = @{
            'Pending' = @('Confirmed', 'Cancelled')
            'Confirmed' = @('Checked in', 'Cancelled')
            'Checked in' = @('Checked out')
            'Checked out' = @()
            'Cancelled' = @()
        }
        $nextStatus = [string]$body.status
        if ($nextStatus -notin $transitions[$reservation.status]) { Send-Error $Context 409 'That reservation status change is not allowed.'; return }
        $reservation.status = $nextStatus
        $room = @($account.data.rooms | Where-Object { $_.id -eq $reservation.roomId } | Select-Object -First 1)[0]
        if ($nextStatus -eq 'Checked in') { $room.status = 'Occupied' }
        if ($nextStatus -eq 'Checked out') { $room.status = 'Cleaning' }
        Save-Database
        Send-Json $Context 200 @{ reservation = $reservation }
        return
    }

    if ($method -eq 'POST' -and $path -eq '/api/rooms') {
        $number = [string]$body.number
        $type = ([string]$body.type).Trim()
        $rate = 0.0
        $validRate = [double]::TryParse(
            [string]$body.rate, [Globalization.NumberStyles]::Float,
            [Globalization.CultureInfo]::InvariantCulture, [ref]$rate
        )
        if ($number -notmatch '^[A-Za-z0-9-]{1,12}$') { Send-Error $Context 400 'Enter a valid room number (up to 12 letters, numbers, or hyphens).'; return }
        if ($type.Length -lt 2 -or $type.Length -gt 80) { Send-Error $Context 400 'Enter a room type between 2 and 80 characters.'; return }
        if (-not $validRate -or $rate -lt 0.01 -or $rate -gt 1000000) { Send-Error $Context 400 'Enter a nightly rate between 0.01 and 1,000,000.'; return }
        if (@($account.data.rooms | Where-Object { $_.number -eq $number }).Count -gt 0) { Send-Error $Context 409 'That room number already exists at your property.'; return }
        $room = [pscustomobject]@{ id = New-Id; number = $number; type = $type; rate = $rate; status = 'Available' }
        $account.data.rooms = @($account.data.rooms) + @($room)
        Save-Database
        Send-Json $Context 201 @{ room = $room }
        return
    }

    if ($path -match '^/api/rooms/([a-fA-F0-9]{32})$' -and $method -eq 'PATCH') {
        $room = @($account.data.rooms | Where-Object { $_.id -eq $Matches[1] } | Select-Object -First 1)[0]
        if ($null -eq $room) { Send-Error $Context 404 'Room not found.'; return }
        $nextStatus = [string]$body.status
        if ($nextStatus -notin @('Available', 'Cleaning', 'Maintenance')) { Send-Error $Context 400 'Choose Available, Cleaning, or Maintenance.'; return }
        if ($room.status -eq 'Occupied') { Send-Error $Context 409 'An occupied room status changes when its guest checks out.'; return }
        $room.status = $nextStatus
        Save-Database
        Send-Json $Context 200 @{ room = $room }
        return
    }
    Send-Error $Context 404 'That API route does not exist.'
}

if ($Port -lt 1024 -or $Port -gt 65535) { throw 'Choose a port between 1024 and 65535.' }
if (-not (Test-Path -LiteralPath $dataDirectory)) {
    New-Item -ItemType Directory -Path $dataDirectory | Out-Null
}
if (Test-Path -LiteralPath $databasePath) {
    $existingDatabase = [System.IO.File]::ReadAllText($databasePath)
    try {
        $script:database = ConvertFrom-Json -InputObject $existingDatabase
        if ($null -eq $script:database -or $null -eq $script:database.users) { throw 'Database structure is invalid.' }
    } catch { throw "Cannot load hotel data from '$databasePath': $($_.Exception.Message)" }
} else {
    $script:database = New-EmptyDatabase
    Save-Database
}

$migratedDatabase = $false
foreach ($storedAccount in @($script:database.users)) {
    if ($null -eq $storedAccount.profile.PSObject.Properties['currency']) {
        $storedAccount.profile | Add-Member -NotePropertyName currency -NotePropertyValue 'USD'
        $migratedDatabase = $true
    }
    if ($null -eq $storedAccount.profile.PSObject.Properties['currencyMode']) {
        $storedAccount.profile | Add-Member -NotePropertyName currencyMode -NotePropertyValue 'display-only'
        $migratedDatabase = $true
    }
    if ($null -eq $storedAccount.profile.PSObject.Properties['sidebarColor']) {
        $storedAccount.profile | Add-Member -NotePropertyName sidebarColor -NotePropertyValue '#183c35'
        $migratedDatabase = $true
    }
    if ($null -eq $storedAccount.profile.PSObject.Properties['themeColor']) {
        $storedAccount.profile | Add-Member -NotePropertyName themeColor -NotePropertyValue '#183c35'
        $migratedDatabase = $true
    }
    if ($null -eq $storedAccount.data.PSObject.Properties['trash']) {
        $storedAccount.data | Add-Member -NotePropertyName trash -NotePropertyValue @()
        $migratedDatabase = $true
    }
    if ($null -eq $storedAccount.data.PSObject.Properties['photos']) {
        $storedAccount.data | Add-Member -NotePropertyName photos -NotePropertyValue @()
        $migratedDatabase = $true
    }
}
if ($migratedDatabase) { Save-Database }

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://127.0.0.1:$Port/")
try { $listener.Start() } catch { throw "Cannot start MehStay on port $Port. Choose another port with -Port. $($_.Exception.Message)" }
Write-Host "MehStay is running at http://127.0.0.1:$Port/"
Write-Host 'Your hotel accounts and records are stored privately in the data folder.'
Write-Host 'Press Ctrl+C to stop the server.'

$assets = @{
    '/styles.css' = @{ file = 'styles.css'; type = 'text/css; charset=utf-8' }
    '/app.js' = @{ file = 'app.js'; type = 'application/javascript; charset=utf-8' }
    '/favicon.svg' = @{ file = 'favicon.svg'; type = 'image/svg+xml; charset=utf-8' }
}
while ($listener.IsListening) {
    $context = $null
    try {
        $context = $listener.GetContext()
        $response = $context.Response
        $response.Headers.Add('X-Content-Type-Options', 'nosniff')
        $response.Headers.Add('X-Frame-Options', 'DENY')
        $response.Headers.Add('Referrer-Policy', 'same-origin')
        $response.Headers.Add('Cache-Control', 'no-store')
        $response.Headers.Add('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; font-src 'self'; script-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'")
        if ($context.Request.Url.AbsolutePath.StartsWith('/api/')) {
            Handle-Api $context
            continue
        }
        $asset = $assets[$context.Request.Url.AbsolutePath]
        if ($null -ne $asset) {
            $filePath = Join-Path $root $asset.file
            if (-not (Test-Path -LiteralPath $filePath)) { Send-Error $context 404 'Website asset not found.'; continue }
            $bytes = [System.IO.File]::ReadAllBytes($filePath)
            $response.ContentType = $asset.type
            $response.ContentLength64 = $bytes.Length
            $response.OutputStream.Write($bytes, 0, $bytes.Length)
            $response.Close()
            continue
        }
        if ($context.Request.HttpMethod -notin @('GET', 'HEAD')) { Send-Error $context 405 'Method not allowed.'; continue }
        $html = [System.IO.File]::ReadAllBytes((Join-Path $root 'index.html'))
        $response.ContentType = 'text/html; charset=utf-8'
        $response.ContentLength64 = $html.Length
        if ($context.Request.HttpMethod -eq 'GET') { $response.OutputStream.Write($html, 0, $html.Length) }
        $response.Close()
    } catch {
        Write-Host ("Request failed: " + $_.Exception.Message)
        if ($null -ne $context) {
            try { Send-Error $context 500 'Something went wrong while handling your request.' } catch { Write-Host ("Failed to send error response: " + $_.Exception.Message) }
        }
    }
}

