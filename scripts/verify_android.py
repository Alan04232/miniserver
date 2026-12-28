"""Fail APK CI if the generated or final Android manifest loses security controls."""
import argparse, pathlib, xml.etree.ElementTree as ET
NS='{http://schemas.android.com/apk/res/android}'
def verify_manifest(path):
    root=ET.parse(path).getroot(); app=root.find('application')
    assert app is not None, 'missing Android application'
    assert app.get(NS+'usesCleartextTraffic')=='false', 'cleartext not disabled'
    assert app.get(NS+'allowBackup')=='false', 'backup not disabled'
    assert app.get(NS+'networkSecurityConfig'), 'missing network security config'
    assert app.get(NS+'dataExtractionRules'), 'missing data extraction rules'
    assert app.get(NS+'debuggable','false')!='true', 'debuggable build cannot be distributed'
def verify_generated(main):
    verify_manifest(main/'AndroidManifest.xml')
    xml=ET.parse(main/'res/xml/helix_network_security.xml').getroot()
    base=xml.find('base-config');assert base is not None and base.get('cleartextTrafficPermitted')=='false'
    anchors=base.findall('trust-anchors/certificates');assert len(anchors)==1 and anchors[0].get('src')=='system'
    assert xml.find('debug-overrides') is None
    transfer=ET.parse(main/'res/xml/helix_data_extraction_rules.xml').getroot();assert transfer.find('device-transfer/exclude') is not None
    assert any('HelixNetworkPackage()' in path.read_text() for path in main.rglob('MainApplication.kt')), 'native transport not registered'
    assert (main/'java/com/alan/helix/security/HelixNetworkModule.java').is_file()
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('generated',nargs='?',type=pathlib.Path);p.add_argument('--manifest',type=pathlib.Path);a=p.parse_args()
    if a.manifest:verify_manifest(a.manifest)
    elif a.generated:verify_generated(a.generated)
    else:p.error('specify generated directory or APK manifest')
    print('Android security manifest checks passed')
