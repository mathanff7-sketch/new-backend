// controllers/bookingController.js
//
// The actual business logic behind each route. Kept separate from
// routes/bookingRoutes.js so the routing table stays a readable, one-line-
// per-route summary of the API.

const Booking = require('../models/Booking');
const { sendCustomerConfirmation, sendAdminNotification } = require('../utils/emailService');

/**
 * POST /api/book
 * Public endpoint called directly by the booking form in index.html.
 */
async function createBooking(req, res) {
  const { name, phone, email, service, date, time, message } = req.body;

  // Prevent double-booking the same slot. This assumes one artist handling
  // one appointment at a time, which fits a "Private Makeup Atelier" — if
  // Subaluxe later has multiple artists working in parallel, this check
  // should be relaxed (e.g. only block exact duplicates per-artist).
  const conflict = await Booking.findOne({
    date,
    time,
    status: { $ne: 'cancelled' },
  });

  if (conflict) {
    return res.status(409).json({
      success: false,
      message:
        'That date and time is already booked. Please choose a different slot.',
    });
  }

  const booking = await Booking.create({
    name,
    phone,
    email,
    service,
    date,
    time,
    message,
  });

  // Emails are a "nice to have" on top of the booking, not the source of
  // truth — the booking is already safely in the database at this point.
  // allSettled means a failure emailing the customer doesn't stop the
  // admin notification (or vice versa), and neither failure fails the request.
  const [customerEmail, adminEmail] = await Promise.allSettled([
    sendCustomerConfirmation(booking),
    sendAdminNotification(booking),
  ]);

  if (customerEmail.status === 'rejected' || customerEmail.value?.sent === false) {
    console.warn('[booking] Customer confirmation email did not send for booking', booking._id.toString());
  }
  if (adminEmail.status === 'rejected' || adminEmail.value?.sent === false) {
    console.warn('[booking] Admin notification email did not send for booking', booking._id.toString());
  }

  res.status(201).json({
    success: true,
    message:
      'Appointment booked successfully! A confirmation email is on its way to your inbox.',
    booking: {
      id: booking._id,
      name: booking.name,
      service: booking.service,
      date: booking.date,
      time: booking.time,
      status: booking.status,
    },
  });
}

/**
 * GET /api/bookings
 * Admin-only. Supports optional ?status=&date=&service= filters and lists
 * soonest-first so the business can see what's coming up next.
 */
async function getBookings(req, res) {
  const { status, date, service } = req.query;
  const filter = {};

  if (status) {
    if (!Booking.STATUS_OPTIONS.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `status filter must be one of: ${Booking.STATUS_OPTIONS.join(', ')}`,
      });
    }
    filter.status = status;
  }
  if (date) filter.date = date;
  if (service) filter.service = service;

  const bookings = await Booking.find(filter).sort({ date: 1, time: 1 });

  res.json({
    success: true,
    count: bookings.length,
    bookings,
  });
}

/**
 * PATCH /api/bookings/:id
 * Admin-only. Body: { "status": "confirmed" | "cancelled" | "completed" | "pending" }
 * Lets the business move a booking through its lifecycle after reviewing it.
 */
async function updateBookingStatus(req, res) {
  const { id } = req.params;
  const { status } = req.body;

  if (!status || !Booking.STATUS_OPTIONS.includes(status)) {
    return res.status(400).json({
      success: false,
      message: `status is required and must be one of: ${Booking.STATUS_OPTIONS.join(', ')}`,
    });
  }

  const booking = await Booking.findByIdAndUpdate(
    id,
    { status },
    { new: true, runValidators: true }
  );

  if (!booking) {
    return res.status(404).json({ success: false, message: 'Booking not found' });
  }

  res.json({
    success: true,
    message: 'Booking status updated',
    booking,
  });
}

module.exports = { createBooking, getBookings, updateBookingStatus };
