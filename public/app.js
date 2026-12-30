const roomsListEl = document.getElementById('rooms-list');
const roomSelectEl = document.getElementById('roomId');
const bookingsBodyEl = document.getElementById('bookings-body');
const formEl = document.getElementById('booking-form');
const messageEl = document.getElementById('form-message');
const pricePreviewEl = document.getElementById('price-preview');

let roomsCache = [];

function formatVnd(amount) {
  return `${amount.toLocaleString('vi-VN')} đ`;
}

function showMessage(text, type) {
  messageEl.textContent = text;
  messageEl.className = `message ${type}`;
}

function updatePricePreview() {
  const room = roomsCache.find((r) => r.id === roomSelectEl.value);
  const checkIn = document.getElementById('checkIn').value;
  const checkOut = document.getElementById('checkOut').value;

  if (!room || !checkIn || !checkOut || checkOut <= checkIn) {
    pricePreviewEl.textContent = 'Chọn ngày hợp lệ để xem tạm tính (giảm 10% từ 5 đêm).';
    return;
  }

  const start = new Date(`${checkIn}T00:00:00Z`);
  const end = new Date(`${checkOut}T00:00:00Z`);
  const nights = Math.round((end - start) / (1000 * 60 * 60 * 24));
  const subtotal = nights * room.pricePerNight;
  const discount = nights >= 5 ? Math.round(subtotal * 0.1) : 0;
  const total = subtotal - discount;

  pricePreviewEl.textContent =
    discount > 0
      ? `${nights} đêm — Tạm tính: ${formatVnd(total)} (đã giảm ${formatVnd(discount)})`
      : `${nights} đêm — Tạm tính: ${formatVnd(total)}`;
}

async function loadRooms() {
  const res = await fetch('/api/rooms');
  const data = await res.json();
  roomsCache = data.rooms;

  roomsListEl.innerHTML = roomsCache
    .map(
      (room) => `
      <div class="room-item">
        <div>
          <strong>${room.id} - ${room.name}</strong>
          <span>Tối đa ${room.maxGuests} khách</span>
        </div>
        <div class="room-price">${formatVnd(room.pricePerNight)}/đêm</div>
      </div>`
    )
    .join('');

  roomSelectEl.innerHTML = roomsCache
    .map((room) => `<option value="${room.id}">${room.id} - ${room.name} (${formatVnd(room.pricePerNight)})</option>`)
    .join('');

  updatePricePreview();
}

async function loadBookings() {
  const res = await fetch('/api/bookings');
  const data = await res.json();

  bookingsBodyEl.innerHTML = data.bookings
    .map(
      (b) => `
      <tr>
        <td><strong>${b.id}</strong></td>
        <td>${b.roomId} (${b.roomName})</td>
        <td>${b.guestName}<br><small>${b.email}</small></td>
        <td>${b.checkIn} → ${b.checkOut} (${b.nights} đêm)</td>
        <td>${b.guests}</td>
        <td>${formatVnd(b.totalPrice)}</td>
        <td><span class="badge ${b.status}">${b.status === 'confirmed' ? 'Đã xác nhận' : 'Đã hủy'}</span></td>
        <td>
          ${
            b.status === 'confirmed'
              ? `<button class="btn-cancel" data-id="${b.id}">Hủy đơn</button>`
              : '-'
          }
        </td>
      </tr>`
    )
    .join('');
}

formEl.addEventListener('submit', async (event) => {
  event.preventDefault();
  showMessage('', '');

  const payload = {
    roomId: roomSelectEl.value,
    guestName: document.getElementById('guestName').value,
    email: document.getElementById('email').value,
    checkIn: document.getElementById('checkIn').value,
    checkOut: document.getElementById('checkOut').value,
    guests: Number(document.getElementById('guests').value)
  };

  const res = await fetch('/api/bookings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  const data = await res.json();
  if (!res.ok) {
    showMessage(data.error || 'Đặt phòng thất bại', 'error');
    return;
  }

  showMessage(`Đặt phòng thành công! Mã đơn: ${data.booking.id}`, 'success');
  formEl.reset();
  await loadBookings();
  updatePricePreview();
});

bookingsBodyEl.addEventListener('click', async (event) => {
  const button = event.target.closest('.btn-cancel');
  if (!button) return;

  const bookingId = button.dataset.id;
  const res = await fetch(`/api/bookings/${encodeURIComponent(bookingId)}`, {
    method: 'DELETE'
  });

  if (res.ok) {
    showMessage(`Đã hủy đơn ${bookingId}`, 'success');
    await loadBookings();
  }
});

roomSelectEl.addEventListener('change', updatePricePreview);
document.getElementById('checkIn').addEventListener('change', updatePricePreview);
document.getElementById('checkOut').addEventListener('change', updatePricePreview);

(async function init() {
  await loadRooms();
  await loadBookings();
})();