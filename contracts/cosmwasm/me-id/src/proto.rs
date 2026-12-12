//! Minimal protobuf encoding and decoding for the three ME queries that
//! CosmWasm contracts are allowed to call. Hand-written so the crate stays
//! small and builds on Rust 1.78 without a protobuf code generator.

pub(crate) fn put_varint(buf: &mut Vec<u8>, mut v: u64) {
    while v >= 0x80 {
        buf.push((v as u8) | 0x80);
        v >>= 7;
    }
    buf.push(v as u8);
}

fn put_key(buf: &mut Vec<u8>, field: u32, wire_type: u8) {
    put_varint(buf, ((field as u64) << 3) | wire_type as u64);
}

/// Writes a string field. Empty strings are skipped, as proto3 does.
pub(crate) fn put_string(buf: &mut Vec<u8>, field: u32, s: &str) {
    if s.is_empty() {
        return;
    }
    put_bytes(buf, field, s.as_bytes());
}

pub(crate) fn put_bytes(buf: &mut Vec<u8>, field: u32, b: &[u8]) {
    put_key(buf, field, 2);
    put_varint(buf, b.len() as u64);
    buf.extend_from_slice(b);
}

/// Writes a varint field (uint64, int64, enum). Zero is skipped, as proto3 does.
pub(crate) fn put_uint(buf: &mut Vec<u8>, field: u32, v: u64) {
    if v == 0 {
        return;
    }
    put_key(buf, field, 0);
    put_varint(buf, v);
}

/// Writes an embedded message field. Always written, even when empty,
/// because ME's responses use non-nullable embedded messages.
#[cfg(any(test, feature = "mock"))]
pub(crate) fn put_message(buf: &mut Vec<u8>, field: u32, inner: &[u8]) {
    put_bytes(buf, field, inner);
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Value<'a> {
    Varint(u64),
    Bytes(&'a [u8]),
    Fixed64(u64),
    Fixed32(u32),
}

impl<'a> Value<'a> {
    pub(crate) fn as_u64(&self) -> Result<u64, String> {
        match self {
            Value::Varint(v) | Value::Fixed64(v) => Ok(*v),
            Value::Fixed32(v) => Ok(*v as u64),
            Value::Bytes(_) => Err("expected a number, found bytes".into()),
        }
    }

    pub(crate) fn as_bytes(&self) -> Result<&'a [u8], String> {
        match self {
            Value::Bytes(b) => Ok(b),
            _ => Err("expected bytes, found a number".into()),
        }
    }

    pub(crate) fn as_string(&self) -> Result<String, String> {
        let b = self.as_bytes()?;
        String::from_utf8(b.to_vec()).map_err(|_| "invalid UTF-8 in string field".to_string())
    }
}

pub(crate) struct Reader<'a> {
    buf: &'a [u8],
    pos: usize,
}

impl<'a> Reader<'a> {
    pub(crate) fn new(buf: &'a [u8]) -> Self {
        Reader { buf, pos: 0 }
    }

    fn varint(&mut self) -> Result<u64, String> {
        let mut result = 0u64;
        let mut shift = 0u32;
        loop {
            let b = *self.buf.get(self.pos).ok_or("truncated varint")?;
            self.pos += 1;
            if shift >= 64 {
                return Err("varint too long".into());
            }
            result |= ((b & 0x7f) as u64) << shift;
            if b < 0x80 {
                return Ok(result);
            }
            shift += 7;
        }
    }

    fn take(&mut self, n: usize) -> Result<&'a [u8], String> {
        let end = self.pos.checked_add(n).ok_or("length overflow")?;
        let s = self.buf.get(self.pos..end).ok_or("truncated field")?;
        self.pos = end;
        Ok(s)
    }

    /// Returns the next (field number, value), or None at the end of the buffer.
    pub(crate) fn next_field(&mut self) -> Result<Option<(u32, Value<'a>)>, String> {
        if self.pos >= self.buf.len() {
            return Ok(None);
        }
        let key = self.varint()?;
        let field = (key >> 3) as u32;
        let value = match key & 7 {
            0 => Value::Varint(self.varint()?),
            1 => {
                let b = self.take(8)?;
                Value::Fixed64(u64::from_le_bytes(b.try_into().map_err(|_| "bad fixed64")?))
            }
            2 => {
                let len = self.varint()? as usize;
                Value::Bytes(self.take(len)?)
            }
            5 => {
                let b = self.take(4)?;
                Value::Fixed32(u32::from_le_bytes(b.try_into().map_err(|_| "bad fixed32")?))
            }
            other => return Err(format!("unsupported wire type {other}")),
        };
        Ok(Some((field, value)))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn round_trips_fields() {
        let mut buf = Vec::new();
        put_string(&mut buf, 1, "me1abc");
        put_uint(&mut buf, 2, 300);
        let mut inner = Vec::new();
        put_string(&mut inner, 1, "x");
        put_message(&mut buf, 3, &inner);

        let mut r = Reader::new(&buf);
        let (f, v) = r.next_field().unwrap().unwrap();
        assert_eq!((f, v.as_string().unwrap()), (1, "me1abc".to_string()));
        let (f, v) = r.next_field().unwrap().unwrap();
        assert_eq!((f, v.as_u64().unwrap()), (2, 300));
        let (f, v) = r.next_field().unwrap().unwrap();
        assert_eq!(f, 3);
        assert_eq!(v.as_bytes().unwrap(), inner.as_slice());
        assert!(r.next_field().unwrap().is_none());
    }

    #[test]
    fn rejects_truncated_input() {
        let mut r = Reader::new(&[0x0a, 0x05, b'a']);
        assert!(r.next_field().is_err());
    }
}
