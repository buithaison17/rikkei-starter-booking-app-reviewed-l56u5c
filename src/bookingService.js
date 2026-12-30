const ROOMS = [
  { id: 'R101', name: 'Standard Single', pricePerNight: 500000, maxGuests: 1 },
  { id: 'R102', name: 'Deluxe Double', pricePerNight: 850000, maxGuests: 2 },
  { id: 'R201', name: 'Family Suite', pricePerNight: 1400000, maxGuests: 4 },
  { id: 'R202', name: 'Executive Studio', pricePerNight: 1100000, maxGuests: 2 }
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MAX_GUEST_NAME_LENGTH = 100;
const MAX_EMAIL_LENGTH = 120;
const LONG_STAY_THRESHOLD = 5;
const LONG_STAY_DISCOUNT_RATE = 0.1;

class BookingError extends Error {
  constructor(message, statusCode = 400, code = 'VALIDATION_ERROR') {
    super(message);
    this.name = 'BookingError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

function isValidCalendarDate(dateStr) {
  if (typeof dateStr !== 'string' || !DATE_REGEX.test(dateStr)) {
    return false;
  }
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function calculateNights(checkIn, checkOut) {
  const [y1, m1, d1] = checkIn.split('-').map(Number);
  const [y2, m2, d2] = checkOut.split('-').map(Number);
  const startMs = Date.UTC(y1, m1 - 1, d1);
  const endMs = Date.UTC(y2, m2 - 1, d2);
  return Math.round((endMs - startMs) / (1000 * 60 * 60 * 24));
}

function hasDateOverlap(startA, endA, startB, endB) {
  return startA < endB && endA > startB;
}

function calculateTotalPrice(pricePerNight, nights) {
  const subtotal = pricePerNight * nights;
  const discountRate = nights >= LONG_STAY_THRESHOLD ? LONG_STAY_DISCOUNT_RATE : 0;
  const discount = Math.round(subtotal * discountRate);
  return {
    nights,
    subtotal,
    discount,
    totalPrice: subtotal - discount
  };
}

function validateBookingInput(payload, rooms) {
  if (!payload || typeof payload !== 'object') {
    throw new BookingError('Dữ liệu đặt phòng không hợp lệ');
  }

  const { roomId, guestName, email, checkIn, checkOut, guests } = payload;

  if (typeof roomId !== 'string' || roomId.trim() === '') {
    throw new BookingError('Vui lòng chọn phòng');
  }
  const room = rooms.find((item) => item.id === roomId.trim());
  if (!room) {
    throw new BookingError('Không tìm thấy phòng yêu cầu', 404, 'NOT_FOUND');
  }

  if (typeof guestName !== 'string' || guestName.trim() === '') {
    throw new BookingError('Tên khách hàng không được để trống');
  }
  const normalizedName = guestName.trim();
  if (normalizedName.length > MAX_GUEST_NAME_LENGTH) {
    throw new BookingError(`Tên khách hàng không được vượt quá ${MAX_GUEST_NAME_LENGTH} ký tự`);
  }

  if (typeof email !== 'string' || email.trim() === '') {
    throw new BookingError('Email không được để trống');
  }
  const normalizedEmail = email.trim();
  if (normalizedEmail.length > MAX_EMAIL_LENGTH || !EMAIL_REGEX.test(normalizedEmail)) {
    throw new BookingError('Email không đúng định dạng');
  }

  if (!isValidCalendarDate(checkIn) || !isValidCalendarDate(checkOut)) {
    throw new BookingError('Ngày nhận/trả phòng không hợp lệ (định dạng YYYY-MM-DD)');
  }
  if (checkOut <= checkIn) {
    throw new BookingError('Ngày trả phòng phải sau ngày nhận phòng');
  }

  if (!Number.isInteger(guests) || guests < 1) {
    throw new BookingError('Số lượng khách phải là số nguyên dương');
  }
  if (guests > room.maxGuests) {
    throw new BookingError(`Phòng ${room.name} chỉ chứa tối đa ${room.maxGuests} khách`);
  }

  return {
    room,
    guestName: normalizedName,
    email: normalizedEmail,
    checkIn,
    checkOut,
    guests
  };
}

class BookingService {
  constructor(initialBookings = []) {
    this.rooms = ROOMS.map((room) => ({ ...room }));
    this.bookings = initialBookings.map((booking) => ({ ...booking }));
    this.nextId = 1001 + this.bookings.length;
  }

  listRooms() {
    return this.rooms.map((room) => ({ ...room }));
  }

  listBookings() {
    return this.bookings.map((booking) => ({ ...booking }));
  }

  isRoomAvailable(roomId, checkIn, checkOut) {
    return !this.bookings.some(
      (booking) =>
        booking.roomId === roomId &&
        booking.status !== 'cancelled' &&
        hasDateOverlap(checkIn, checkOut, booking.checkIn, booking.checkOut)
    );
  }

  createBooking(payload) {
    const input = validateBookingInput(payload, this.rooms);

    if (!this.isRoomAvailable(input.room.id, input.checkIn, input.checkOut)) {
      throw new BookingError(
        'Phòng đã được đặt trong khoảng thời gian này',
        409,
        'ROOM_UNAVAILABLE'
      );
    }

    const nights = calculateNights(input.checkIn, input.checkOut);
    const pricing = calculateTotalPrice(input.room.pricePerNight, nights);

    const booking = {
      id: `BK-${this.nextId++}`,
      roomId: input.room.id,
      roomName: input.room.name,
      guestName: input.guestName,
      email: input.email,
      checkIn: input.checkIn,
      checkOut: input.checkOut,
      guests: input.guests,
      nights: pricing.nights,
      subtotal: pricing.subtotal,
      discount: pricing.discount,
      totalPrice: pricing.totalPrice,
      status: 'confirmed',
      createdAt: new Date().toISOString()
    };

    this.bookings.push(booking);
    return { ...booking };
  }

  cancelBooking(bookingId) {
    const booking = this.bookings.find((item) => item.id === bookingId);
    if (!booking) {
      throw new BookingError('Không tìm thấy mã đặt phòng', 404, 'NOT_FOUND');
    }
    if (booking.status === 'cancelled') {
      throw new BookingError('Đơn đặt phòng đã bị hủy trước đó', 409, 'ALREADY_CANCELLED');
    }

    booking.status = 'cancelled';
    booking.cancelledAt = new Date().toISOString();
    return { ...booking };
  }
}

module.exports = {
  ROOMS,
  BookingError,
  BookingService,
  isValidCalendarDate,
  calculateNights,
  hasDateOverlap,
  calculateTotalPrice,
  validateBookingInput
};