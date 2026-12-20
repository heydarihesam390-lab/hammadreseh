# HamMadreseh for Windows 11

The native desktop application for HamMadreseh, built with **WinUI 3**.

## Package and status

- Source archive: [HamMadreseh-Windows-source.zip](source/HamMadreseh-Windows-source.zip)
- Project version: 0.1.0 (current project version; not yet presented as a final public release)
- Architecture: x64
- UI technology: WinUI 3 and Windows App SDK 2.6.5
- Framework: .NET 8

## Build

1. Install Visual Studio 2022 with the Windows App SDK / WinUI 3 tooling, or install the .NET 8 SDK.
2. Download and extract the source archive.
3. Run these commands from the extracted directory:

```powershell
dotnet restore .\HamMadreseh\HamMadreseh.csproj
dotnet build .\HamMadreseh\HamMadreseh.csproj -c Release -p:Platform=x64
```

## Build the installer

Inno Setup 6 is also required to create the Windows installer EXE. The installer scripts are included in the archive under `installer`.

## Screenshots

Updated, authentic Windows showcase screenshots will be added to [docs/showcase/windows](../docs/showcase/windows/) after the current app screens have been captured.

## Security

The app uses a public Supabase publishable key. Never include service-role keys, database passwords, or other privileged credentials in the app or public repository.
