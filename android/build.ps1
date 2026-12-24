$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$java=(Get-Item .tools/jdk*/bin/java.exe).Directory.FullName
$bt=(Get-Item .tools/android-15).FullName
$api=(Get-Item .tools/android-35/android.jar).FullName
function Invoke-BuildStep {param($exe)
 & $exe @args
 if($LASTEXITCODE -ne 0){throw "Build failed: $exe"}
}
New-Item -ItemType Directory -Force out/classes,out/assets,out/dex | Out-Null
Invoke-BuildStep node assets.cjs
Invoke-BuildStep "$bt/aapt2.exe" compile --dir res -o out/res.zip
Invoke-BuildStep "$bt/aapt2.exe" link -o out/base.apk -I .tools/android-35/android.jar --manifest AndroidManifest.xml -A out/assets out/res.zip
Invoke-BuildStep "$java/javac.exe" -encoding UTF-8 -source 8 -target 8 -bootclasspath "$api;$bt/core-lambda-stubs.jar" -d out/classes MainActivity.java
Invoke-BuildStep "$java/jar.exe" cf out/code.jar -C out/classes .
Invoke-BuildStep "$java/java.exe" -cp "$bt/lib/d8.jar" com.android.tools.r8.D8 --min-api 26 --lib $api --output out/dex out/code.jar
Invoke-BuildStep "$java/jar.exe" uf out/base.apk -C out/dex classes.dex
Invoke-BuildStep "$bt/zipalign.exe" -f 4 out/base.apk out/aligned.apk
$keys=Join-Path $env:LOCALAPPDATA 'Lianzhixu\signing'
New-Item -ItemType Directory -Path $keys -Force | Out-Null
$ks=Join-Path $keys 'mobile.jks'
$pw=Join-Path $keys 'password.dpapi'
if(!(Test-Path $ks)){
 $env:LX_SIGN_PASSWORD=[guid]::NewGuid().ToString('N')
 ConvertTo-SecureString $env:LX_SIGN_PASSWORD -AsPlainText -Force | ConvertFrom-SecureString | Set-Content $pw
 Invoke-BuildStep "$java/keytool.exe" -genkeypair -keystore $ks "-storepass:env" LX_SIGN_PASSWORD "-keypass:env" LX_SIGN_PASSWORD -alias mobile -keyalg RSA -keysize 3072 -validity 10000 -dname 'CN=Lianzhixu Android Demo'
}else{
 $env:LX_SIGN_PASSWORD=[System.Net.NetworkCredential]::new('',((Get-Content $pw)|ConvertTo-SecureString)).Password
}
try{
 Invoke-BuildStep "$java/java.exe" -jar "$bt/lib/apksigner.jar" sign --ks $ks --ks-pass env:LX_SIGN_PASSWORD --out out/Lianzhixu-0.1.0.apk out/aligned.apk
}finally{Remove-Item Env:LX_SIGN_PASSWORD}
Invoke-BuildStep "$java/java.exe" -jar "$bt/lib/apksigner.jar" verify --verbose --print-certs out/Lianzhixu-0.1.0.apk
Invoke-BuildStep "$bt/zipalign.exe" -c 4 out/Lianzhixu-0.1.0.apk



