"""Test fixture only. Read an XLSX from stdin and return a copy on stdout.

Change two literal choices in the Trials XML. Leave every formula and its
cached value alone. Use a deterministic, uncompressed container for replay.
"""
from io import BytesIO
import re
import sys
from zipfile import ZipFile, ZipInfo


def swap(xml, reverse=False):
    for ref, old, new in ((b"I12", b"Use", b"Hold"), (b"I32", b"Hold", b"Use")):
        if reverse:
            old, new = new, old
        pattern = b'(<c r="' + ref + b'" [^>]*><is><t[^>]*>)' + old + b'(</t>)'
        xml, count = re.subn(pattern, lambda m: m[1] + new + m[2], xml)
        if count != 1:
            raise ValueError("Expected exactly one " + ref.decode())
    return xml


def changed_copy(source):
    target = "xl/worksheets/sheet2.xml"
    output = BytesIO()
    with ZipFile(BytesIO(source)) as original:
        parts = {name: original.read(name) for name in original.namelist()}
    before = parts[target]
    parts[target] = swap(before)
    if swap(parts[target], reverse=True) != before:
        raise ValueError("The edits did not reverse cleanly")
    with ZipFile(output, "w") as changed:
        for name, data in parts.items():
            info = ZipInfo(name, (2020, 1, 1, 0, 0, 0))
            info.create_system = 0
            info.external_attr = 32
            changed.writestr(info, data)
    return output.getvalue()


if __name__ == "__main__":
    sys.stdout.buffer.write(changed_copy(sys.stdin.buffer.read()))
