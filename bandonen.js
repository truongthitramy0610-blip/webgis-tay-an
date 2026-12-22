/* =========================================================================
   PHẦN 1: CẤU HÌNH BẢN ĐỒ & CÁC LỚP DỮ LIỆU (LEAFLET)
   ========================================================================= */

// Tọa độ khung bao khu vực Tây An [Tây Nam, Đông Bắc]
const boundsTayAn = [
  [13.927244, 108.984253],
  [13.971766, 109.025803]
];

// 4 lớp bản đồ nền (Basemaps)
const googleStreets = L.tileLayer('https://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
  maxZoom: 20, subdomains: ['mt0', 'mt1', 'mt2', 'mt3'], attribution: '&copy; Google Maps'
});

const googleSatellite = L.tileLayer('https://{s}.google.com/vt/lyrs=s,h&x={x}&y={y}&z={z}', {
  maxZoom: 20, subdomains: ['mt0', 'mt1', 'mt2', 'mt3'], attribution: '&copy; Google Satellite'
});

const esriSatellite = L.tileLayer(
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  { maxZoom: 19, attribution: '&copy; Esri World Imagery' }
);

const cartoLight = L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
  maxZoom: 19, attribution: '&copy; CartoDB'
});

// Lớp Tile thửa đất Tây An (đọc từ thư mục ./tiles/)
const lopTileTayAn = L.tileLayer('./tiles/{z}/{x}/{y}.png', {
  minZoom: 13, maxZoom: 17, opacity: 0.9, attribution: 'Thửa đất Tây An – Nhóm 4'
});

// Khởi tạo bản đồ vào thẻ #map
const map = L.map('map', {
  layers: [googleStreets, lopTileTayAn]
}).fitBounds(boundsTayAn);

// Thước tỷ lệ & bảng bật/tắt lớp bản đồ
L.control.scale({ imperial: false }).addTo(map);
L.control.layers(
  {
    'Google Đường phố': googleStreets,
    'Google Vệ tinh': googleSatellite,
    'Esri Vệ tinh': esriSatellite,
    'Bản đồ sáng (CartoDB)': cartoLight
  },
  {
    'Thửa đất Tây An (Tile)': lopTileTayAn
  },
  { collapsed: false }
).addTo(map);


/* =========================================================================
   PHẦN 2: TƯƠNG TÁC TRÊN BẢN ĐỒ (ĐỘ MỜ, TỌA ĐỘ, CHÚ GIẢI, MENU)
   ========================================================================= */

let lastParcelClickEvent = null;

document.getElementById('opacityRange').addEventListener('input', function () {
  lopTileTayAn.setOpacity(parseFloat(this.value));
});

map.on('mousemove', function (e) {
  document.getElementById('coordBar').textContent =
    `Tọa độ trỏ chuột: ${e.latlng.lat.toFixed(5)}°N, ${e.latlng.lng.toFixed(5)}°E | Mức Zoom: ${map.getZoom()}`;
});

map.on('click', function (e) {
  if (e.originalEvent && e.originalEvent === lastParcelClickEvent) return;
  document.getElementById('thongtin').innerHTML = `
    <table class="attr-table">
      <tr><td>Vĩ độ (Lat)</td><td>${e.latlng.lat.toFixed(6)}°N</td></tr>
      <tr><td>Kinh độ (Lon)</td><td>${e.latlng.lng.toFixed(6)}°E</td></tr>
      <tr><td>Mức Zoom</td><td>${map.getZoom()}</td></tr>
    </table>
  `;
});

document.querySelectorAll('.legend-item').forEach(function (item) {
  item.addEventListener('click', function () {
    document.getElementById('thongtin').innerHTML = `
      <table class="attr-table">
        <tr><td>Mã loại đất</td><td><b>${item.dataset.code}</b></td></tr>
        <tr><td>Tên loại đất</td><td>${item.dataset.name}</td></tr>
      </table>
    `;
  });
});

// Đánh dấu mục menu đang xem khi cuộn trang
const navLinks = document.querySelectorAll('.nav-menu a');
const sections = document.querySelectorAll('section[id]');

window.addEventListener('scroll', function () {
  let currentId = '';
  sections.forEach((sec) => {
    if (window.scrollY >= sec.offsetTop - 120) currentId = sec.getAttribute('id');
  });
  navLinks.forEach((link) => {
    if (link.id === 'navBangThuocTinh') return;
    link.classList.toggle('active', link.getAttribute('href') === '#' + currentId);
  });
});


/* =========================================================================
   PHẦN 3: BẢNG THUỘC TÍNH & PHÂN TRANG (ĐỌC TỪ tayan_geojson.js / tayan_84.json)
   ========================================================================= */

let allFeatures = [];
let selectedLayer = null;
let searchResults = [];
let attrCurrentPage = 1;
const ATTR_PAGE_SIZE = 100;

function escapeText(v) {
  if (v === null || v === undefined || v === '') return '—';
  return String(v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getLoaiDat(p) {
  if (p.kh2003 && p.kh2003 !== 'N/am') return p.kh2003;
  if (p.khloaidat && p.khloaidat !== 'N/am') return p.khloaidat;
  return '—';
}

function formatDienTich(val) {
  if (val === null || val === undefined || val === '') return '—';
  const num = Number(val);
  if (Number.isNaN(num)) return '—';
  return num.toLocaleString('vi-VN', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2
  });
}

function buildInfoHtml(p) {
  return `
    <h4>THÔNG TIN THỬA ĐẤT ĐANG CHỌN</h4>
    <div class="parcel-name">Tờ ${escapeText(p.shbando)} · Thửa ${escapeText(p.shthua)}</div>
    <div class="info-grid">
      <div class="info-cell"><small>Mã thửa (thuaid)</small><strong>${escapeText(p.thuaid)}</strong></div>
      <div class="info-cell"><small>Mã xã (xaid)</small><strong>${escapeText(p.xaid)}</strong></div>
      <div class="info-cell"><small>Số tờ bản đồ</small><strong>${escapeText(p.shbando)}</strong></div>
      <div class="info-cell"><small>Số thửa</small><strong>${escapeText(p.shthua)}</strong></div>
      <div class="info-cell"><small>Diện tích</small><strong>${formatDienTich(p.dientich)} m²</strong></div>
      <div class="info-cell"><small>Ký hiệu loại đất</small><strong>${escapeText(getLoaiDat(p))}</strong></div>
    </div>
  `;
}

function renderThongTinThua(p) {
  const html = buildInfoHtml(p);
  const infoMap = document.getElementById('thongtin');
  const infoTable = document.getElementById('selectedParcelInfo');
  if (infoMap) infoMap.innerHTML = html;
  if (infoTable) infoTable.innerHTML = html;
}

function hienBanDo() {
  document.getElementById('tableViewContainer').style.display = 'none';
  document.getElementById('mapViewContainer').style.display = 'grid';
  document.getElementById('mapOnlyTools').style.display = 'flex';
  map.invalidateSize();
}

function chonThua(feature, zoom) {
  if (!feature) return;
  if (document.getElementById('tableViewContainer').style.display !== 'none') {
    hienBanDo();
  }
  if (selectedLayer) map.removeLayer(selectedLayer);
  selectedLayer = L.geoJSON(feature, {
    style: { color: '#e34f25', weight: 3, fillColor: '#ffd166', fillOpacity: 0.4 }
  }).addTo(map);
  if (zoom) {
    const b = selectedLayer.getBounds();
    if (b.isValid()) map.fitBounds(b, { padding: [35, 35], maxZoom: 18 });
  }
  renderThongTinThua(feature.properties || {});
}

function hienBangThuocTinh(page) {
  document.getElementById('mapViewContainer').style.display = 'none';
  document.getElementById('mapOnlyTools').style.display = 'none';
  document.getElementById('tableViewContainer').style.display = 'grid';

  const tableEl = document.getElementById('bang-thuoc-tinh');
  if (!allFeatures.length) {
    tableEl.innerHTML = `
      <div class="bang-topbar"><b>Bảng thuộc tính thửa đất Tây An</b></div>
      <div style="padding: 16px;" class="empty-msg">
        Chưa nạp được dữ liệu hình học. Hãy kiểm tra file <b>tayan_geojson.js</b> nằm cùng thư mục với <b>webgis_moi.html</b> (hoặc chạy qua Live Server để đọc <b>tayan_84.json</b>).
      </div>
    `;
    return;
  }

  const totalPages = Math.max(1, Math.ceil(allFeatures.length / ATTR_PAGE_SIZE));
  attrCurrentPage = Math.min(Math.max(1, page || 1), totalPages);
  const start = (attrCurrentPage - 1) * ATTR_PAGE_SIZE;
  const slice = allFeatures.slice(start, start + ATTR_PAGE_SIZE);

  const rowsHtml = slice.map((f, idx) => {
    const p = f.properties || {};
    const stt = start + idx + 1;
    const maLoai = p.maloaidat !== null && p.maloaidat !== undefined ? p.maloaidat : '—';
    const kyHieu = getLoaiDat(p);
    return `
      <tr onclick="chonThuaTuBang(${start + idx})">
        <td>${stt}</td>
        <td><b>${escapeText(p.thuaid)}</b></td>
        <td>${escapeText(p.shbando)}</td>
        <td>${escapeText(p.shthua)}</td>
        <td>${escapeText(maLoai)} (${escapeText(kyHieu)})</td>
        <td>${formatDienTich(p.dientich)}</td>
      </tr>
    `;
  }).join('');

  tableEl.innerHTML = `
    <div class="bang-topbar">
      <b>Bảng thuộc tính thửa đất Tây An (${allFeatures.length.toLocaleString('vi-VN')} thửa) — Bấm vào dòng để xem trên bản đồ</b>
      <div class="bang-pager">
        <button type="button" onclick="hienBangThuocTinh(${attrCurrentPage - 1})" ${attrCurrentPage <= 1 ? 'disabled' : ''}>&laquo; Trước</button>
        <span>Trang ${attrCurrentPage} / ${totalPages}</span>
        <button type="button" onclick="hienBangThuocTinh(${attrCurrentPage + 1})" ${attrCurrentPage >= totalPages ? 'disabled' : ''}>Sau &raquo;</button>
      </div>
    </div>
    <table class="attr-table">
      <thead>
        <tr>
          <th>STT</th>
          <th>Mã thửa ID</th>
          <th>Số tờ bản đồ</th>
          <th>Số thửa</th>
          <th>Mã loại đất</th>
          <th>Diện tích (m²)</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
  `;
  tableEl.scrollTop = 0;
}

function chonThuaTuBang(idx) {
  const feature = allFeatures[idx];
  if (!feature) return;
  chonThua(feature, true);
}

function initTayAnGeoJSON(gj) {
  if (!gj || !Array.isArray(gj.features)) return;
  allFeatures = gj.features;

  const parcelRenderer = L.canvas({ padding: 0.5 });
  L.geoJSON(gj, {
    renderer: parcelRenderer,
    style: function () {
      return { color: '#000', weight: 0, opacity: 0, fillColor: '#000', fillOpacity: 0 };
    },
    onEachFeature: function (feature, layer) {
      layer.on('click', function (e) {
        lastParcelClickEvent = e.originalEvent;
        L.DomEvent.stopPropagation(e);
        chonThua(feature, false);
        const p = feature.properties || {};
        L.popup().setLatLng(e.latlng).setContent(
          `<b>Thửa ${escapeText(p.shthua)}</b><br>` +
          `Tờ bản đồ: ${escapeText(p.shbando)}<br>` +
          `Loại đất: ${escapeText(getLoaiDat(p))}<br>` +
          `Diện tích: ${formatDienTich(p.dientich)} m²`
        ).openOn(map);
      });
    }
  }).addTo(map);

  if (document.getElementById('tableViewContainer').style.display !== 'none') {
    hienBangThuocTinh(attrCurrentPage);
  }
}

if (window.TAYAN_GEOJSON) {
  initTayAnGeoJSON(window.TAYAN_GEOJSON);
} else if (window.location.protocol !== 'file:') {
  fetch('./tayan_84.json')
    .then((res) => res.json())
    .then((gj) => initTayAnGeoJSON(gj))
    .catch((err) => console.error('Không nạp được tayan_84.json:', err));
}

document.getElementById('btnResetView').addEventListener('click', () => {
  hienBanDo();
  map.fitBounds(boundsTayAn);
});
document.getElementById('btnShowTable').addEventListener('click', () => hienBangThuocTinh(1));
document.getElementById('navBangThuocTinh').addEventListener('click', () => hienBangThuocTinh(1));
document.getElementById('navBanDo').addEventListener('click', hienBanDo);


/* =========================================================================
   PHẦN 4: TRA CỨU / TÌM KIẾM THỬA ĐẤT
   ========================================================================= */

function hienKetQua(features) {
  searchResults = features;
  const list = document.getElementById('resultsList');
  document.getElementById('resultCount').textContent = `${features.length} kết quả`;

  if (!features.length) {
    list.innerHTML = `<div class="empty-msg">Không tìm thấy thửa đất phù hợp.</div>`;
    return;
  }

  list.innerHTML = features.map((f, i) => {
    const p = f.properties || {};
    return `
      <button type="button" class="result-item" data-index="${i}">
        <span>
          <span class="result-title">Thửa ${escapeText(p.shthua)} (Tờ ${escapeText(p.shbando)})</span>
          <span class="result-sub">Mã thửa: ${escapeText(p.thuaid)} · ${formatDienTich(p.dientich)} m²</span>
        </span>
        <span class="land-badge">${escapeText(getLoaiDat(p))}</span>
      </button>
    `;
  }).join('');

  const btns = list.querySelectorAll('.result-item');
  btns.forEach((btn) => {
    btn.addEventListener('click', () => {
      btns.forEach((b) => b.classList.remove('selected'));
      btn.classList.add('selected');
      chonThua(searchResults[Number(btn.dataset.index)], true);
    });
  });
}

function timTheoId() {
  const ma = document.getElementById('inputIdThua').value.trim();
  if (!/^\d+$/.test(ma)) {
    alert('Vui lòng nhập mã thửa (thuaid) dạng số.');
    return;
  }
  let found = allFeatures.filter((f) => Number((f.properties || {}).thuaid) === Number(ma));
  if (!found.length) {
    found = allFeatures.filter((f) => String((f.properties || {}).thuaid || '').includes(ma)).slice(0, 50);
  }
  hienKetQua(found);
  if (found.length) chonThua(found[0], true);
}

function timTheoToThua() {
  const to = document.getElementById('inputLoaiDat').value.trim();
  const thua = document.getElementById('inputDoiTuong').value.trim();
  if (!/^\d+$/.test(to) || (thua !== '' && !/^\d+$/.test(thua))) {
    alert('Vui lòng nhập số tờ (và số thửa nếu có) dạng số.');
    return;
  }
  const found = allFeatures.filter((f) => {
    const p = f.properties || {};
    if (thua === '') return Number(p.shbando) === Number(to);
    return Number(p.shbando) === Number(to) && Number(p.shthua) === Number(thua);
  }).slice(0, 50);
  hienKetQua(found);
  if (found.length) chonThua(found[0], true);
}

document.getElementById('btnTimTheoId').addEventListener('click', timTheoId);
document.getElementById('btnTimThuocTinh').addEventListener('click', timTheoToThua);

document.getElementById('inputIdThua').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') timTheoId();
});
document.getElementById('inputLoaiDat').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') timTheoToThua();
});
document.getElementById('inputDoiTuong').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') timTheoToThua();
});

document.getElementById('btnResetTraCuu').addEventListener('click', function () {
  document.getElementById('inputIdThua').value = '';
  document.getElementById('inputLoaiDat').value = '';
  document.getElementById('inputDoiTuong').value = '';
  searchResults = [];
  document.getElementById('resultCount').textContent = 'Chưa tìm kiếm';
  document.getElementById('resultsList').innerHTML =
    `<div class="empty-msg">Nhập mã thửa hoặc số tờ và số thửa để tra cứu, hoặc bấm trực tiếp vào thửa đất trên bản đồ / dòng trong bảng.</div>`;
  document.getElementById('selectedParcelInfo').innerHTML =
    `<h4>THÔNG TIN THỬA ĐẤT ĐANG CHỌN</h4><div class="empty-msg">Chưa có thửa đất được chọn.</div>`;
  if (selectedLayer) {
    map.removeLayer(selectedLayer);
    selectedLayer = null;
  }
  map.closePopup();
});