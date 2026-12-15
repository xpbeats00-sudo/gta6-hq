"""Check Windows programs the way SmartScreen and antivirus will meet them, before they ship.

    py scripts/check_windows_release.py <file.exe or .zip> ...
        Check each file (in a .zip, every .exe and .dll inside it). Exit 1 if any check fails.
    py scripts/check_windows_release.py --no-scan <files>
        The same without the Microsoft Defender scan.

scripts/package_release.py runs it on dist/GTA6HQ-<version>-Setup.exe and the portable zip after
every build, and CI runs it on the app's exe. Windows only (it uses PowerShell and Defender).

For each program:
  file details   Publisher, product name, description and version must be there, and the version
                 must be Cargo.toml's. Windows shows them on its prompts and under Properties >
                 Details; a program with none is anonymous, which SmartScreen and antivirus guesswork
                 treat as suspicious. (GTA 6 HQ 0.4.0's Setup.exe had none: only an icon.) FAILS.
  manifest       A program named "...Setup" must say how it runs (asInvoker), or Windows may guess
                 it is an old installer and ask for administrator rights. FAILS when missing.
  Defender       Microsoft Defender scans the file with its current definitions (custom scan, no
                 cleanup). Any threat FAILS. Skipped, and said so, where Defender is not available.
  signature      Reported, not failed: GTA 6 HQ is not code-signed, so SmartScreen shows "Windows
                 protected your PC" on new downloads until a version builds reputation. Only a code
                 signing certificate (from a certificate authority, or Microsoft's Trusted Signing)
                 removes that; nothing in the files themselves can. See the README's install notes.

What it cannot check: SmartScreen's reputation for a file. That is decided by Microsoft's servers
from signatures and download history, not by anything that can be tested offline.
Standard library only.
"""
import json, os, re, subprocess, sys, tempfile, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFENDER = os.path.join(os.environ.get('ProgramFiles', r'C:\Program Files'), 'Windows Defender', 'MpCmdRun.exe')


def version():
    text = open(os.path.join(ROOT, 'Cargo.toml'), encoding='utf-8').read()
    return re.search(r'^version\s*=\s*"([^"]+)"', text, re.M).group(1)


def powershell(script):
    out = subprocess.run(['powershell', '-NoProfile', '-NonInteractive', '-Command', script], capture_output=True, text=True)
    return out.stdout.strip()


def details(path):
    """File details and signature, read by Windows itself."""
    script = f"""
$f = '{path.replace("'", "''")}'
$v = (Get-Item -LiteralPath $f).VersionInfo
$s = Get-AuthenticodeSignature -LiteralPath $f
[pscustomobject]@{{
  company = $v.CompanyName; product = $v.ProductName; description = $v.FileDescription
  fileVersion = $v.FileVersion; productVersion = $v.ProductVersion; copyright = $v.LegalCopyright
  signature = "$($s.Status)"; signer = "$($s.SignerCertificate.Subject)"
}} | ConvertTo-Json -Compress"""
    return json.loads(powershell(script) or '{}')


def manifest_level(path):
    """The requestedExecutionLevel in the program's embedded manifest, or '' if it has none."""
    data = open(path, 'rb').read()
    m = re.search(rb'requestedExecutionLevel\s+level="([a-zA-Z]+)"', data)
    return m.group(1).decode() if m else ''


def defender(path):
    """(ok, message). ok is None where Defender cannot run here."""
    if not os.path.exists(DEFENDER):
        return None, 'Microsoft Defender is not available here'
    out = subprocess.run([DEFENDER, '-Scan', '-ScanType', '3', '-File', os.path.normpath(path), '-DisableRemediation'], capture_output=True, text=True)
    text = (out.stdout + out.stderr).strip()
    if 'found no threats' in text:
        return True, 'no threats'
    # A detection is said in words ("found 1 threats", "Threat : ..."). MpCmdRun also exits 2 when
    # it cannot scan at all (on a CI runner whose Defender service is not started it says "Failed
    # with hr = 0x800106ba"), so the exit code alone does not mean a threat.
    if re.search(r'found [1-9]\d* threat|^\s*Threat\s*:', text, re.I | re.M):
        return False, next((l for l in text.splitlines() if re.search(r'threat', l, re.I)), 'a threat was found')
    last = text.splitlines()[-1] if text else ''
    return None, f'could not scan (exit {out.returncode}): {last}'


def check(path, label, scan, want):
    problems, notes = [], []
    d = details(path)
    missing = [k for k in ('company', 'product', 'description', 'fileVersion', 'productVersion') if not (d.get(k) or '').strip()]
    if missing:
        problems.append('no file details: ' + ', '.join(missing) + ' missing (Windows shows an anonymous program)')
    elif want and want not in (d.get('fileVersion') or '') and want not in (d.get('productVersion') or ''):
        problems.append(f"its version is {d.get('fileVersion')}, not Cargo.toml's {want}")
    level = manifest_level(path)
    named_setup = re.search(r'setup|install', os.path.basename(label), re.I)
    if named_setup and level != 'asInvoker':
        problems.append('no manifest saying it runs as the user (asInvoker): Windows may ask for administrator rights' if not level else f'its manifest asks for {level}')
    if d.get('signature') == 'Valid':
        notes.append(f"signed by {d.get('signer')}")
    else:
        notes.append(f"not code-signed ({d.get('signature', 'unknown')}): SmartScreen will warn on new downloads")
    if scan:
        ok, message = defender(path)
        if ok is False:
            problems.append(f'Microsoft Defender: {message}')
        else:
            notes.append(f'Defender: {message}')
    print(f"{'FAIL' if problems else 'ok  '}  {label}")
    if not missing:
        print(f"      {d.get('product')} {d.get('fileVersion')} - {d.get('company')} - manifest: {level or 'none'}")
    for p in problems:
        print(f'      PROBLEM: {p}')
    for n in notes:
        print(f'      note: {n}')
    return not problems


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    if not args:
        sys.exit(__doc__)
    if os.name != 'nt':
        sys.exit('This check runs on Windows.')
    scan = '--no-scan' not in sys.argv
    want = version()
    good = True
    for arg in args:
        if arg.lower().endswith('.zip'):
            with tempfile.TemporaryDirectory() as tmp, zipfile.ZipFile(arg) as z:
                for name in z.namelist():
                    if name.lower().endswith(('.exe', '.dll')):
                        z.extract(name, tmp)
                        good &= check(os.path.normpath(os.path.join(tmp, name)), f'{os.path.basename(arg)}: {name}', scan, want)
        else:
            good &= check(os.path.abspath(arg), os.path.basename(arg), scan, want)
    print('All Windows checks passed.' if good else 'Windows checks FAILED.')
    sys.exit(0 if good else 1)


if __name__ == '__main__':
    main()
