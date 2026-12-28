# Run .\installer\build.ps1 to rebuild with embedded frontend assets.
# With an empty redist/, missing runtimes are downloaded at install time.
# -Offline downloads both full Microsoft installers before packaging.
param([switch]$Offline)
$ErrorActionPreference = 'Stop'
Push-Location (Split-Path $PSScriptRoot)
try {
    $compiler = "$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe"
    if (!(Test-Path $compiler)) { $compiler = (Get-Command ISCC.exe).Source }
    $app = 'src-tauri\target\release\course-todo.exe'
    npm.cmd ci
    if ($LASTEXITCODE) {
        # Windows may keep esbuild.exe locked while a Vite preview/dev server is running;
        # fall back to an in-place install that does not wipe node_modules.
        Write-Warning 'npm ci failed (a running dev/preview server may lock esbuild.exe); retrying with npm install...'
        npm.cmd install --no-audit --no-fund
        if ($LASTEXITCODE) { throw 'npm ci / npm install failed' }
    }
    npm.cmd run build
    if ($LASTEXITCODE) { throw 'Frontend build failed' }
    cargo build --release --manifest-path src-tauri\Cargo.toml --features tauri/custom-protocol
    if ($LASTEXITCODE) { throw 'Rust build failed' }
    if (!(Test-Path $app -PathType Leaf)) { throw "Missing $app" }
    if ($Offline) {
        New-Item -ItemType Directory -Force installer\redist | Out-Null
        $urls = @{
            'MicrosoftEdgeWebview2Setup.exe' = 'https://go.microsoft.com/fwlink/?linkid=2124701'
            'vc_redist.x64.exe' = 'https://aka.ms/vs/17/release/vc_redist.x64.exe'
        }
        foreach ($file in $urls.Keys) {
            $dest = "installer\redist\$file"
            curl.exe -fSL --retry 2 -o "$dest.part.exe" $urls[$file]
            if ($LASTEXITCODE) { throw "Download failed for $file" }
            $sig = Get-AuthenticodeSignature -LiteralPath "$dest.part.exe"
            if ($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notlike 'CN=Microsoft Corporation,*') {
                throw "Invalid Microsoft signature on $file"
            }
            Move-Item -LiteralPath "$dest.part.exe" -Destination $dest -Force
        }
    }
    & $compiler installer\course-todo.iss
    if ($LASTEXITCODE) { throw 'ISCC failed' }
    $setup = Get-Item installer\output\CourseTodo-Setup-1.0.0-basic.exe
    $sha = [System.Security.Cryptography.SHA256]::Create()
    $fs = [System.IO.File]::OpenRead($setup.FullName)
    try {
        $hash = ([BitConverter]::ToString($sha.ComputeHash($fs))).Replace('-', '')
    } finally {
        $fs.Dispose()
        $sha.Dispose()
    }
    Write-Output "$($setup.FullName) ($($setup.Length) bytes)"
    Write-Output "SHA256 $hash"
} finally {
    Pop-Location
}
