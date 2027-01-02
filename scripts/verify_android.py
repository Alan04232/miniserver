"""Fail APK CI if the generated or final Android manifest loses security controls."""
import argparse, pathlib, xml.etree.ElementTree as ET
NS='{http://schemas.android.com/apk/res/android}'
TOOLS='{http://schemas.android.com/tools}'
FORBIDDEN={'SYSTEM_ALERT_WINDOW','INSTALL_PACKAGES','DELETE_PACKAGES','CAMERA','RECORD_AUDIO','ACCESS_FINE_LOCATION','ACCESS_COARSE_LOCATION','READ_CONTACTS','READ_SMS','READ_EXTERNAL_STORAGE','WRITE_EXTERNAL_STORAGE'}
def verify_manifest(path):
    root=ET.parse(path).getroot(); app=root.find('application')
    assert app is not None, 'missing Android application'
    assert any(x.get(NS+'name')=='android.permission.REQUEST_INSTALL_PACKAGES' and x.get(TOOLS+'node')!='remove' for x in root.findall('uses-permission'))
    provider=next(x for x in app.findall('provider') if x.get(NS+'authorities')=='com.alan.helix.updates')
    assert provider.get(NS+'exported')=='false' and provider.get(NS+'grantUriPermissions')=='true'
    for permission in root.findall('uses-permission') + root.findall('uses-permission-sdk-23'):
        name=permission.get(NS+'name','')
        if permission.get(TOOLS+'node')!='remove':
            assert name not in {'android.permission.'+p for p in FORBIDDEN}, 'unnecessary permission: '+name
    assert app.get(NS+'usesCleartextTraffic')=='false', 'cleartext not disabled'
    assert app.get(NS+'allowBackup')=='false', 'backup not disabled'
    assert app.get(NS+'networkSecurityConfig'), 'missing network security config'
    assert app.get(NS+'dataExtractionRules'), 'missing data extraction rules'
    assert app.get(NS+'debuggable','false')!='true', 'debuggable build cannot be distributed'
def verify_generated(main):
    paths=ET.parse(main/'res/xml/helix_update_paths.xml').getroot()
    assert len(paths)==1 and paths[0].tag=='cache-path' and paths[0].get('path')=='helix-install/'
    verify_manifest(main/'AndroidManifest.xml')
    xml=ET.parse(main/'res/xml/helix_network_security.xml').getroot()
    base=xml.find('base-config');assert base is not None and base.get('cleartextTrafficPermitted')=='false'
    anchors=base.findall('trust-anchors/certificates');assert len(anchors)==1 and anchors[0].get('src')=='system'
    assert xml.find('debug-overrides') is None
    transfer=ET.parse(main/'res/xml/helix_data_extraction_rules.xml').getroot();assert transfer.find('device-transfer/exclude') is not None
    assert any('setRecentsScreenshotEnabled(false)' in path.read_text() for path in main.rglob('MainActivity.kt')), 'recent screen protection missing'
    assert any('HelixNetworkPackage()' in path.read_text() for path in main.rglob('MainApplication.kt')), 'native transport not registered'
    assert (main/'java/com/alan/helix/security/HelixNetworkModule.java').is_file()
    assert (main/"java/com/alan/helix/security/HelixVault.java").is_file()
    assert "HelixVault(reactContext)" in (main/"java/com/alan/helix/security/HelixNetworkPackage.kt").read_text()
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('generated',nargs='?',type=pathlib.Path);p.add_argument('--manifest',type=pathlib.Path);a=p.parse_args()
    if a.manifest:verify_manifest(a.manifest)
    elif a.generated:verify_generated(a.generated)
    else:p.error('specify generated directory or APK manifest')
    print('Android security manifest checks passed')
