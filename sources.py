"""Acquire and reconcile the two files in Mendeley release 1."""
import csv
import hashlib
import io
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parent
URL = 'https://data.mendeley.com/public-api/zip/vs2vjzkw5h/download/1'
CSV = 'knitting_dataset.csv'
BOOK = 'raw_data_production_reports_20222.xlsx'
HASHES = {
    CSV: '6fdf972d3ee4027502d357fa84a8152a77b7b6f02aa3f37982450e860ec7a999',
    BOOK: '52a886f5eb01d5c114d56dcc54fa0698cfb82a73563536bbff2c93ffed9f2f7f',
}


def verify(files):
    for name, expected in HASHES.items():
        if hashlib.sha256(files[name]).hexdigest() != expected:
            raise ValueError(f'Unexpected contents for {name}')


def download():
    with urlopen(URL, timeout=60) as res, ZipFile(io.BytesIO(res.read())) as archive:
        files = {name: archive.read('knitting-dataset/' + name) for name in HASHES}
    verify(files)
    for name, content in files.items():
        (ROOT / 'data' / name).write_bytes(content)


def workbook_rows():
    """Read only the pinned sheet's cached scalar values and shared strings."""
    with ZipFile(ROOT / 'data' / BOOK) as z:
        strings = [''.join(t.itertext()) for t in ET.fromstring(z.read('xl/sharedStrings.xml'))]
        for _, row in ET.iterparse(z.open('xl/worksheets/sheet1.xml')):
            if not row.tag.endswith('}row'):
                continue
            cells = {}
            for cell in row.findall('{*}c'):
                col = cell.attrib['r'].rstrip('0123456789')
                value = cell.findtext('{*}v')
                cells[col] = strings[int(value)] if cell.get('t') == 's' else value
            if cells.get('B') and row.attrib['r'] != '1':
                yield int(row.attrib['r']), cells
            row.clear()


def records():
    verify({name: (ROOT / 'data' / name).read_bytes() for name in HASHES})
    with (ROOT / 'data' / CSV).open(encoding='cp1252', newline='') as stream:
        yield from zip(workbook_rows(), csv.DictReader(stream), strict=True)


if __name__ == '__main__':
    download()
