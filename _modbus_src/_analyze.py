import zipfile, os, json

zp = r"E:\ai\2026-08-03-22-11-56\_modbus_src\modbus.zip"
ext = r"E:\ai\2026-08-03-22-11-56\_modbus_src\extracted"

with zipfile.ZipFile(zp) as z:
    n = z.namelist()
    print("总条目数:", len(n))
    # 顶层目录结构
    tops = set()
    for x in n:
        if '/' in x:
            tops.add(x.split('/')[0])
        else:
            tops.add(x)
    print("顶层条目:", sorted(tops))
    print("\n--- 全部条目（按路径）---")
    for x in sorted(n):
        print(x)
    # 技术栈特征文件
    sig = [".pubspec.yaml", "package.json", "build.gradle", ".csproj", "main.dart",
           "index.html", "requirements.txt", "pyproject.toml", "Cargo.toml",
           "go.mod", "AndroidManifest.xml", "Info.plist", "tauri.conf.json",
           "electron.js", "main.js", "main.py", "pom.xml", "build.gradle.kts"]
    print("\n--- 技术栈特征文件命中 ---")
    hits = [x for x in n if any(s in x.lower() for s in sig)]
    if hits:
        for h in sorted(hits):
            print(h)
    else:
        print("（未命中常见特征文件，下面列出所有含配置/源码后缀的条目）")
        exts = (".yaml",".yml",".json",".gradle",".xml",".dart",".js",".ts",
                ".py",".cs",".java",".kt",".html",".toml",".mod",".rs")
        for x in sorted(n):
            if x.lower().endswith(exts):
                print(x)
