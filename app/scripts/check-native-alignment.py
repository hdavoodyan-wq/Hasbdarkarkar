"""Check 64-bit ELF PT_LOAD segment alignment inside an APK (no extraction)."""
import struct
import sys
import zipfile

with zipfile.ZipFile(sys.argv[1]) as apk:
    native = [n for n in apk.namelist() if n.startswith(("lib/arm64-v8a/", "lib/x86_64/")) and n.endswith(".so")]
    if not any(n.startswith("lib/arm64-v8a/") for n in native):
        raise SystemExit("arm64-v8a library missing")
    for name in native:
        data = apk.read(name)
        if data[:6] != b"\x7fELF\x02\x01" or len(data)<64:
            raise SystemExit("Unexpected ELF format: "+name)
        phoff = struct.unpack_from("<Q",data,32)[0]
        phsize, phnum = struct.unpack_from("<HH",data,54)
        if phsize<56 or not phnum or phoff+phsize*phnum>len(data):
            raise SystemExit("Invalid ELF table: "+name)
        found=False
        for i in range(phnum):
            base=phoff+phsize*i
            ptype=struct.unpack_from("<I",data,base)[0]
            if ptype==1:
                found=True
                offset,vaddr=struct.unpack_from("<QQ",data,base+8)
                align=struct.unpack_from("<Q",data,base+48)[0]
                if align<16384 or offset%16384!=vaddr%16384:
                    raise SystemExit("Native library lacks 16 KB alignment: "+name)
        if not found: raise SystemExit("No load segments: "+name)
    print("64-bit native alignment checked:",len(native))
