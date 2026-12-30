# -*- coding: utf-8 -*-
"""三命法排盘 安卓 APK 打包脚本（不依赖 Gradle / Android Studio，只用 JDK + build-tools + android.jar）

用法：
    python build_apk.py            # 用最新构建的网页打包并覆盖 out/ 下的同版本 APK
前置：
    1) 先在 禄命排盘网页源码 目录执行 python build.py，生成 禄命法排盘.html
    2) 工具链（自动识别，Windows 本机 / Linux 构建机通用）：
       - 环境变量 SMF_TC 指向含 jdk/、bt/、platform/android.jar 的目录；未设置时若本机默认目录存在则用它
       - 否则用 ANDROID_HOME（或 ANDROID_SDK_ROOT）下最新的 build-tools 与 android-35（或更高）platform，JDK 取 JAVA_HOME 或 PATH
产物：
    android/out/三命法排盘-vX.Y.apk（Windows 本机还会复制一份到 WORKDIR）
签名：
    默认 keystore/sanmingfa.jks，密码取环境变量 SMF_KS_PASS，或 keystore/pass.txt（不进仓库）；
    别名取 SMF_KS_ALIAS，默认 sanmingfa；密钥路径可用 SMF_KS 覆盖。
    密钥生成后务必妥善保存：以后发新版必须用同一个密钥签名才能覆盖安装。
    CI 上设置 SMF_NO_GEN_KS=1，密钥缺失时直接报错，不会悄悄生成新密钥。
"""
import os, re, shutil, subprocess, sys, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
NEWCHAT = os.path.dirname(HERE)
WEB = os.path.join(NEWCHAT, '禄命排盘网页源码')
DEFAULT_TC = 'C:/Users/s1011/WorkBuddy/2026-12-30-12-47-18/.toolchain'
WORKDIR = os.environ.get('SMF_OUT') or 'C:/Users/s1011/WorkBuddy/2026-12-30-12-47-18'
IS_WIN = os.name == 'nt'


def resolve_toolchain():
    tc = os.environ.get('SMF_TC') or (DEFAULT_TC if os.path.isdir(DEFAULT_TC) else '')
    if tc:
        return (os.path.join(tc, 'jdk'), os.path.join(tc, 'bt'), os.path.join(tc, 'platform', 'android.jar'))
    sdk = os.environ.get('ANDROID_HOME') or os.environ.get('ANDROID_SDK_ROOT') or ''
    bt = jar = ''
    bt_root = os.path.join(sdk, 'build-tools')
    if os.path.isdir(bt_root):
        ds = [d for d in os.listdir(bt_root) if re.match(r'^\d+\.\d+\.\d+$', d)]
        if ds:
            bt = os.path.join(bt_root, sorted(ds, key=lambda s: [int(x) for x in s.split('.')])[-1])
    pl_root = os.path.join(sdk, 'platforms')
    if os.path.isdir(pl_root):
        ds = [d for d in os.listdir(pl_root) if re.match(r'^android-\d+$', d)]
        if ds:
            pick = 'android-35' if 'android-35' in ds else sorted(ds, key=lambda s: int(s.split('-')[1]))[-1]
            jar = os.path.join(pl_root, pick, 'android.jar')
    return os.environ.get('JAVA_HOME', ''), bt, jar


JAVA_HOME, BT, ANDROID_JAR = resolve_toolchain()


def tool(name):
    """JDK 里的工具（java / javac / keytool）；没有 JDK 目录时用 PATH 上的。"""
    if JAVA_HOME and os.path.isdir(os.path.join(JAVA_HOME, 'bin')):
        p = os.path.join(JAVA_HOME, 'bin', name + ('.exe' if IS_WIN else ''))
        if os.path.exists(p):
            return p
    p = shutil.which(name)
    return p or (name + ('.exe' if IS_WIN else ''))


def bt_tool(name):
    """build-tools 里的工具（aapt2 / zipalign）。"""
    for cand in (os.path.join(BT, name + ('.exe' if IS_WIN else '')), os.path.join(BT, name)):
        if BT and os.path.exists(cand):
            return cand
    return shutil.which(name) or name


_paths = []
if JAVA_HOME and os.path.isdir(os.path.join(JAVA_HOME, 'bin')):
    _paths.append(os.path.join(JAVA_HOME, 'bin'))
if BT:
    _paths.append(os.path.join(BT, 'lib'))
ENV = dict(os.environ)
if JAVA_HOME:
    ENV['JAVA_HOME'] = JAVA_HOME
ENV['PATH'] = os.pathsep.join(_paths + [os.environ.get('PATH', '')])

BUILD = os.path.join(HERE, 'build')
KS_DIR = os.path.join(HERE, 'keystore')
KS = os.environ.get('SMF_KS') or os.path.join(KS_DIR, 'sanmingfa.jks')
ALIAS = os.environ.get('SMF_KS_ALIAS') or 'sanmingfa'
MIN_SDK, TARGET_SDK = '24', '34'
APP_LABEL = '三命法排盘'


def read_pass():
    if os.environ.get('SMF_KS_PASS'):
        return os.environ['SMF_KS_PASS']
    f = os.path.join(KS_DIR, 'pass.txt')
    if os.path.exists(f):
        return open(f, encoding='utf8').read().strip()
    return ''


KS_PASS = read_pass()


def sh(cmd, cwd=None):
    print('>', os.path.basename(cmd[0]), ' '.join(x for x in cmd[1:4]))
    p = subprocess.run(cmd, cwd=cwd or HERE, env=ENV, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding='utf8', errors='replace')
    if p.returncode != 0:
        print(p.stdout)
        raise SystemExit('失败：' + ' '.join(cmd[:3]))
    return p.stdout


def read_version():
    s = open(os.path.join(WEB, 'src', 'app.js'), encoding='utf8').read()
    m = re.search(r"\{\s*v:\s*'v(\d+)\.(\d+)'", s)
    if not m:
        raise SystemExit('读不到 app.js 的版本号')
    maj, mi = int(m.group(1)), int(m.group(2))
    return f'{maj}.{mi}', maj * 10000 + mi * 100


def ensure_keystore():
    if os.path.exists(KS):
        return
    if os.environ.get('SMF_NO_GEN_KS') == '1':
        raise SystemExit('找不到签名密钥：' + KS + '（CI 上请检查 secrets.KEYSTORE_B64）')
    if not KS_PASS:
        raise SystemExit('找不到签名密码：请设置环境变量 SMF_KS_PASS，或写入 keystore/pass.txt')
    os.makedirs(KS_DIR, exist_ok=True)
    sh([tool('keytool'), '-genkeypair', '-keystore', KS, '-storetype', 'PKCS12',
        '-alias', ALIAS, '-keyalg', 'RSA', '-keysize', '2048', '-validity', '10950',
        '-storepass', KS_PASS, '-keypass', KS_PASS, '-dname', 'CN=Sanmingfa Paipan, OU=Personal, O=Sanmingfa, C=CN'])


def add_dex(apk_in, dex, apk_out):
    with zipfile.ZipFile(apk_in) as zi, zipfile.ZipFile(apk_out, 'w') as zo:
        for it in zi.infolist():
            data = zi.read(it.filename)
            zo.writestr(it, data, compress_type=it.compress_type)
        zi_ = zipfile.ZipInfo('classes.dex', date_time=(2026, 1, 1, 0, 0, 0))
        zi_.compress_type = zipfile.ZIP_DEFLATED
        zo.writestr(zi_, open(dex, 'rb').read())


def main():
    for need, label in [(BT, 'build-tools'), (ANDROID_JAR, 'android.jar（platform）')]:
        if not need or not os.path.exists(need):
            raise SystemExit('缺少 Android 工具链：' + label + '；请设置 SMF_TC 或 ANDROID_HOME')
    if not shutil.which(tool('javac')):
        raise SystemExit('找不到 javac：请设置 JAVA_HOME 或安装 JDK 17')
    print('> 工具链: build-tools=%s; platform=%s' % (BT, ANDROID_JAR))
    ver_name, ver_code = read_version()
    html = os.path.join(WEB, '禄命法排盘.html')
    if not os.path.exists(html):
        raise SystemExit('没有找到构建好的网页：' + html)

    # 1) 资源与网页资源
    if os.path.isdir(BUILD):
        shutil.rmtree(BUILD)
    os.makedirs(os.path.join(BUILD, 'assets', 'www'))
    os.makedirs(os.path.join(BUILD, 'dex'))
    shutil.copy2(html, os.path.join(BUILD, 'assets', 'www', 'index.html'))

    # 2) aapt2 编译资源 + 链接
    aapt2 = bt_tool('aapt2')
    sh([aapt2, 'compile', '--dir', 'res', '-o', os.path.join(BUILD, 'res.zip')])
    base_apk = os.path.join(BUILD, 'base.apk')
    sh([aapt2, 'link', '-o', base_apk, '-I', ANDROID_JAR,
        '--manifest', os.path.join(HERE, 'AndroidManifest.xml'), '-R', os.path.join(BUILD, 'res.zip'),
        '-A', os.path.join(BUILD, 'assets'), '--java', os.path.join(BUILD, 'gen'),
        '--min-sdk-version', MIN_SDK, '--target-sdk-version', TARGET_SDK,
        '--version-code', str(ver_code), '--version-name', ver_name, '--auto-add-overlay', '--warn-manifest-validation'])

    # 3) javac
    srcs = []
    for root, _, files in os.walk(os.path.join(BUILD, 'gen')):
        srcs += [os.path.join(root, f) for f in files if f.endswith('.java')]
    for root, _, files in os.walk(os.path.join(HERE, 'src')):
        srcs += [os.path.join(root, f) for f in files if f.endswith('.java')]
    classes = os.path.join(BUILD, 'classes')
    os.makedirs(classes)
    out = subprocess.run([tool('javac'), '-encoding', 'UTF-8', '-source', '8', '-target', '8',
                          '-Xlint:-options', '-nowarn', '-classpath', ANDROID_JAR, '-d', classes] + srcs,
                         env=ENV, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding='utf8', errors='replace')
    if out.returncode != 0:
        print(out.stdout)
        raise SystemExit('javac 失败')
    print('> javac ok:', len(srcs), 'files')

    # 4) d8 -> classes.dex
    cls = []
    for root, _, files in os.walk(classes):
        cls += [os.path.join(root, f) for f in files if f.endswith('.class')]
    sh([tool('java'), '-cp', os.path.join(BT, 'lib', 'd8.jar'), 'com.android.tools.r8.D8',
        '--release', '--min-api', MIN_SDK, '--lib', ANDROID_JAR, '--output', os.path.join(BUILD, 'dex')] + cls)

    # 5) 把 classes.dex 并入 APK，再对齐、签名
    unsigned = os.path.join(BUILD, 'unsigned.apk')
    add_dex(base_apk, os.path.join(BUILD, 'dex', 'classes.dex'), unsigned)
    aligned = os.path.join(BUILD, 'aligned.apk')
    sh([bt_tool('zipalign'), '-f', '4', unsigned, aligned])
    ensure_keystore()
    outdir = os.path.join(HERE, 'out')
    os.makedirs(outdir, exist_ok=True)
    final = os.path.join(outdir, f'{APP_LABEL}-v{ver_name}.apk')
    if os.path.exists(final):
        os.remove(final)
    sh([tool('java'), '-jar', os.path.join(BT, 'lib', 'apksigner.jar'), 'sign',
        '--ks', KS, '--ks-key-alias', ALIAS, '--ks-pass', 'pass:' + KS_PASS, '--key-pass', 'pass:' + KS_PASS,
        '--out', final, aligned])
    print('> 签名完成:', final, os.path.getsize(final), '字节')

    # 6) 校验 + 复制到工作目录（仅当该目录存在）
    v = subprocess.run([tool('java'), '-jar', os.path.join(BT, 'lib', 'apksigner.jar'), 'verify', '--verbose', '--print-certs', final],
                       env=ENV, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding='utf8', errors='replace')
    print('\n'.join(l for l in v.stdout.splitlines() if any(k in l for k in ('Verifies', 'v1 scheme', 'v2 scheme', 'v3 scheme', 'certificate SHA-256', 'DN:'))))
    if v.returncode != 0:
        raise SystemExit('apksigner 校验未通过')
    badging = subprocess.run([aapt2, 'dump', 'badging', final], env=ENV, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding='utf8', errors='replace').stdout
    for l in badging.splitlines():
        if l.startswith(('package:', 'sdkVersion', 'targetSdkVersion', 'application-label', 'uses-permission', 'launchable-activity', 'native-code')):
            print(' ', l)
    if os.path.isdir(WORKDIR):
        dst = os.path.join(WORKDIR, os.path.basename(final))
        shutil.copy2(final, dst)
        print('> 已复制到', dst)


if __name__ == '__main__':
    main()
