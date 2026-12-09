# Short commands for the router container. Use through r.cmd:   .\r help
param([string]$cmd = "help", [string]$prof = "free-3way")

$img = "copperline-router"
$app = "/opt/copperline-router"
$root = $PSScriptRoot
$policy = if ($prof -like "faux") { "$app/test/policies/faux.json" } else { "$app/policies/$prof.json" }
$mount = @("-v", "${root}:$app", "-v", "${root}\.pi-router:/traces")
$envFile = if (Test-Path "$root\.env") { @("--env-file", "$root\.env") } else { @() }

switch ($cmd) {
  "build"    { docker build -t $img $root }
  "check"    { docker run --rm @mount --entrypoint bash $img "$app/scripts/container-smoke.sh" }
  "fake"     { docker run --rm @mount --entrypoint bash $img "$app/scripts/test-faux.sh" }
  "nextcall" { docker run --rm @mount -e EXTRA_EXT=$app/test/fixtures/faux-tiers.ts -e FAUX_FAILS=2 --entrypoint bash $img "$app/scripts/test-next-call.sh" faux3/strong faux1/cheap }
  "test"     { docker run --rm @envFile -e ROUTER_POLICY=$policy @mount --entrypoint bash $img "$app/scripts/container-smoke.sh" }
  "pi"       {
    if ($prof -eq "faux") { docker run -it --rm -e ROUTER_POLICY=$policy @mount $img -e "$app/test/fixtures/faux-tiers.ts" --model router/auto }
    else { docker run -it --rm @envFile -e ROUTER_POLICY=$policy @mount $img }
  }
  "traces"   {
    $f = Get-ChildItem "$root\.pi-router\*.jsonl" -ErrorAction SilentlyContinue | Sort-Object LastWriteTime | Select-Object -Last 1
    if ($f) { Write-Host "== $($f.Name)"; Get-Content $f } else { Write-Host "No traces yet in .pi-router\" }
  }
  "guide"    { Get-Content "$root\TESTING.md" }
  "profiles" { Get-ChildItem "$root\policies\*.json" | ForEach-Object { $_.BaseName } }
  default {
    Write-Host @"
Usage: .\r <command> [profile]      (profile defaults to free-3way; see .\r profiles)

  .\r build             build the Docker image (once, or after changing the Dockerfile)
  .\r check             no keys: Pi loads the plugin, unit tests pass
  .\r fake              no keys, `$0: real Pi run on 3 fake models, checks step-up and switch
  .\r nextcall          no keys: does a model switch take effect at the next call?
  .\r test [profile]    one real routed task with your keys from .env
  .\r pi [profile]      open Pi interactively with the router (.\r pi faux = fake models)
  .\r guide             print the step-by-step test guide with expected output (TESTING.md)
  .\r traces            show the latest decision records
  .\r profiles          list the available profiles
"@
  }
}
