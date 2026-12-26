//! Small Rust JNI module. Uses FNV-1a for inexpensive RSS duplicate detection;
//! it is not a cryptographic or authentication primitive.
use jni::objects::{JClass, JString};
use jni::sys::jlong;
use jni::JNIEnv;

pub fn fingerprint(value: &str) -> u64 {
    let mut state: u64 = 0xcbf29ce484222325;
    for b in value.as_bytes() {
        state ^= *b as u64;
        state = state.wrapping_mul(0x100000001b3);
    }
    state
}

#[no_mangle]
#[allow(non_snake_case)]
pub extern "system" fn Java_dev_miniserver_miniserver_RustCore_fingerprint(
    mut env: JNIEnv,
    _cls: JClass,
    text: JString,
) -> jlong {
    match env.get_string(&text) {
        Ok(value) => fingerprint(value.to_string_lossy().as_ref()) as jlong,
        Err(_) => 0,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn identical_inputs_are_identical() {
        assert_eq!(fingerprint("headline"), fingerprint("headline"));
    }
    #[test]
    fn changed_inputs_are_different() {
        assert_ne!(fingerprint("headline"), fingerprint("headline2"));
    }
    #[test]
    fn standard_fnv_vectors() {
        assert_eq!(fingerprint(""), 0xcbf29ce484222325);
        assert_eq!(fingerprint("hello"), 0xa430d84680aabd0b);
    }
}
