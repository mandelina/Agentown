"""Build offline install packages on macOS without installing or starting the app."""
import argparse
import os
from pathlib import Path
import plistlib
import shutil
import struct
import subprocess
import tempfile
import xml.etree.ElementTree as ET

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
VERSION = "0.16.0"


def run(*args, cwd=ROOT, **env):
    subprocess.run(args, cwd=cwd, check=True, env={**os.environ, **env})


def build(target, system, arch, personal):
    flags = "-s -w" + (" -H=windowsgui" if system == "windows" else "")
    tags = ["-tags=personal"] if personal else []
    run("go", "build", "-trimpath", "-buildvcs=false", *tags, "-ldflags="+flags,
        "-o", target, ".", GOOS=system, GOARCH=arch, CGO_ENABLED="0")
    data = target.read_bytes()
    if ((ROOT / "personal.js").read_bytes() in data) != personal:
        raise ValueError("Unexpected character pack in " + str(target))


def mac_package(work, output, edition):
    app = work / "root/Agentown.app"
    contents = app / "Contents"
    resources = contents / "Resources"
    resources.mkdir(parents=True)
    (contents / "MacOS").mkdir()
    binary = contents / "MacOS/Agentown"
    for arch in ("arm64", "amd64"):
        build(work / arch, "darwin", arch, edition == "Personal")
    run("lipo", "-create", work / "arm64", work / "amd64", "-output", binary)
    run("lipo", binary, "-verify_arch", "arm64", "x86_64")
    shutil.copyfile(HERE / "Agentown.icns", resources / "Agentown.icns")
    shutil.copyfile(ROOT / "THREE-LICENSE", resources / "THREE-LICENSE")
    shutil.copyfile(ROOT / "web/LICENSE", resources / "LUCIDE-LICENSE")
    identifier = "local.agentown." + edition.lower()
    info = dict(CFBundleName="Agentown", CFBundleDisplayName="Agentown",
                CFBundleIdentifier=identifier, CFBundleExecutable="Agentown",
                CFBundleIconFile="Agentown.icns", CFBundlePackageType="APPL",
                CFBundleVersion="16", CFBundleShortVersionString=VERSION,
                CFBundleInfoDictionaryVersion="6.0", LSMinimumSystemVersion="13.0",
                LSUIElement=True, NSHighResolutionCapable=True)
    (contents / "Info.plist").write_bytes(plistlib.dumps(info))
    run("codesign", "--force", "--sign", "-", "--timestamp=none", app)
    run("codesign", "--verify", "--strict", "--all-architectures", app)
    # Do not relocate to a similarly named app in a backup or a mounted disk image.
    components = work / "components.plist"
    run("pkgbuild", "--analyze", "--root", work / "root", components)
    items = plistlib.loads(components.read_bytes())
    for item in items:
        item["BundleIsRelocatable"] = False
    components.write_bytes(plistlib.dumps(items))
    package = work / f"Agentown-{edition}-macOS-Universal.pkg"
    run("pkgbuild", "--root", work / "root", "--component-plist", components,
        "--identifier", identifier+".pkg", "--version", VERSION,
        "--install-location", "/Applications", package)
    run("pkgutil", "--expand-full", package, work / "check")
    package_info = ET.parse(work / "check/PackageInfo").getroot()
    if (package_info.get("install-location") != "/Applications" or
            package_info.get("postinstall-action", "none") != "none" or
            package_info.get("relocatable") != "false" or (work / "check/Scripts").exists()):
        raise ValueError("Unexpected installation path or actions")
    checked = work / "check/Payload/Agentown.app"
    run("codesign", "--verify", "--strict", "--all-architectures", checked)
    for item in app.rglob("*"):
        if item.is_file():
            unpacked = checked / item.relative_to(app)
            if unpacked.read_bytes() != item.read_bytes():
                raise ValueError("Invalid package payload: " + str(unpacked))
    if not os.access(checked / "Contents/MacOS/Agentown", os.X_OK):
        raise ValueError("Package is missing executable permissions")
    shutil.copyfile(package, output / package.name)


def windows_package(work, output, edition, arch):
    name, machine = {"amd64": ("x64", 0x8664), "arm64": ("ARM64", 0xaa64)}[arch]
    app = work / "Agentown.exe"
    build(app, "windows", arch, edition == "Personal")
    setup = work / f"Agentown-{edition}-Windows-{name}-Setup.exe"
    for filename in ("setup_windows.go", "register.ps1"):
        shutil.copyfile(HERE / filename, work / filename)
    flags = f"-s -w -H=windowsgui -X main.edition={edition} -X main.version={VERSION}"
    run("go", "build", "-trimpath", "-tags=installer", "-ldflags="+flags,
        "-o", setup, "setup_windows.go", cwd=work, CGO_ENABLED="0", GOOS="windows", GOARCH=arch)
    for file in (app, setup):
        data = file.read_bytes()
        pe = struct.unpack_from("<I", data, 60)[0]
        if data[pe:pe+4] != b"PE\0\0" or struct.unpack_from("<H", data, pe+4)[0] != machine:
            raise ValueError("Unexpected Windows target")
    if app.read_bytes() not in setup.read_bytes():
        raise ValueError("Missing installer payload")
    shutil.copyfile(setup, output / setup.name)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--personal", action="store_true")
    parser.add_argument("--platform", choices=("all", "mac", "windows"), default="all")
    args = parser.parse_args()
    edition = "Personal" if args.personal else "Standard"
    output = ROOT / "build/installers" / edition
    output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output) as directory:
        work = Path(directory)
        if args.platform != "windows":
            mac_package(work, output, edition)
        if args.platform != "mac":
            for arch in ("amd64", "arm64"):
                windows_package(work, output, edition, arch)
    print(output)
