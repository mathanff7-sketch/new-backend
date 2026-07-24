// utils/emailService.js
//
// Sends two emails whenever a booking is created:
//   1. A confirmation email to the customer.
//   2. A notification email to the business (so the booking doesn't just
//      sit invisibly in the database).
//
// Uses Nodemailer over plain SMTP so it isn't locked to one provider —
// Gmail is the default (matching the business's existing subaluxe@gmail.com
// address from the footer), but any SMTP host/port works via the .env
// values. See .env.example for exactly which variables to set and how to
// get a Gmail App Password.

const nodemailer = require('nodemailer');

let transporter = null;
let transporterReady = false;

/**
 * Lazily creates (and verifies) the SMTP transporter the first time it's
 * needed, rather than at require-time. This means a missing/bad email
 * config only affects email sending — it never stops the API server from
 * starting and accepting bookings.
 */
function getTransporter() {
  if (transporter) return transporter;

  const { EMAIL_HOST, EMAIL_PORT, EMAIL_USER, EMAIL_PASS } = process.env;

  if (!EMAIL_USER || !EMAIL_PASS) {
    console.warn(
      '[email] EMAIL_USER / EMAIL_PASS are not set — booking emails will be skipped. ' +
        'See .env.example to configure them.'
    );
    return null;
  }

  transporter = nodemailer.createTransport({
    host: EMAIL_HOST || 'smtp.gmail.com',
    port: Number(EMAIL_PORT) || 587,
    secure: Number(EMAIL_PORT) === 465, // true for 465 (SSL), false for 587 (STARTTLS)
    auth: {
      user: EMAIL_USER,
      pass: EMAIL_PASS,
    },
  });

  transporter
    .verify()
    .then(() => {
      transporterReady = true;
      console.log('[email] SMTP transporter verified and ready.');
    })
    .catch((err) => {
      transporterReady = false;
      console.error(
        '[email] SMTP verification failed — check EMAIL_USER/EMAIL_PASS in .env.',
        err.message
      );
    });

  return transporter;
}

function formatServiceDate(booking) {
  // booking.date is "YYYY-MM-DD"; render a friendlier form for emails
  // without pulling in a date-formatting library.
  const [year, month, day] = booking.date.split('-');
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  return `${parseInt(day, 10)} ${monthNames[parseInt(month, 10) - 1]} ${year}`;
}

function formatServiceTime(booking) {
  const [hourStr, minute] = booking.time.split(':');
  const hour = parseInt(hourStr, 10);
  const period = hour >= 12 ? 'PM' : 'AM';
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${minute} ${period}`;
}

async function sendCustomerConfirmation(booking) {
  const t = getTransporter();
  if (!t) return { sent: false, reason: 'Email not configured' };

  const friendlyDate = formatServiceDate(booking);
  const friendlyTime = formatServiceTime(booking);

  try {
    await t.sendMail({
      from: `"Subaluxe - Private Makeup Atelier" <${process.env.EMAIL_USER}>`,
      to: booking.email,
      subject: 'Your Appointment Request - Subaluxe',
      html: `
        <div style="font-family: Georgia, serif; max-width: 500px; margin: 0 auto; color: #361e27;">
          <div style="background-color: #7a0339; padding: 24px; text-align: center; border-radius: 8px 8px 0 0;">
            <h1 style="color: #cca45b; margin: 0; letter-spacing: 2px; font-size: 20px;">SUBALUXE</h1>
          </div>
          <div style="padding: 24px; border: 1px solid #eee; border-top: none; border-radius: 0 0 8px 8px;">
            <p>Hi ${booking.name},</p>
            <p>Thank you for booking with us! We've received your appointment request with the following details:</p>
            <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
              <tr><td style="padding: 6px 0; color: #888;">Service</td><td style="padding: 6px 0;"><strong>${booking.service}</strong></td></tr>
              <tr><td style="padding: 6px 0; color: #888;">Date</td><td style="padding: 6px 0;"><strong>${friendlyDate}</strong></td></tr>
              <tr><td style="padding: 6px 0; color: #888;">Time</td><td style="padding: 6px 0;"><strong>${friendlyTime}</strong></td></tr>
            </table>
            <p>This is a request, not a final confirmation — our team will contact you shortly at <strong>${booking.phone}</strong> to confirm availability.</p>
            <p style="margin-top: 24px;">Warmly,<br>Subaluxe Team</p>
          </div>
        </div>
      `,
    });
    return { sent: true };
  } catch (err) {
    console.error('[email] Failed to send customer confirmation:', err.message);
    return { sent: false, reason: err.message };
  }
}

async function sendAdminNotification(booking) {
  const t = getTransporter();
  if (!t) return { sent: false, reason: 'Email not configured' };

  const adminEmail = process.env.ADMIN_EMAIL || process.env.EMAIL_USER;
  const friendlyDate = formatServiceDate(booking);
  const friendlyTime = formatServiceTime(booking);

  try {
    await t.sendMail({
      from: `"Subaluxe Booking System" <${process.env.EMAIL_USER}>`,
      to: adminEmail,
      subject: `New Booking: ${booking.service} on ${friendlyDate}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto;">
          <h2 style="color: #7a0339;">New Appointment Booked</h2>
          <table style="width: 100%; border-collapse: collapse;">
            <tr><td style="padding: 6px 0; color: #888;">Name</td><td style="padding: 6px 0;">${booking.name}</td></tr>
            <tr><td style="padding: 6px 0; color: #888;">Phone</td><td style="padding: 6px 0;">${booking.phone}</td></tr>
            <tr><td style="padding: 6px 0; color: #888;">Email</td><td style="padding: 6px 0;">${booking.email}</td></tr>
            <tr><td style="padding: 6px 0; color: #888;">Service</td><td style="padding: 6px 0;">${booking.service}</td></tr>
            <tr><td style="padding: 6px 0; color: #888;">Date</td><td style="padding: 6px 0;">${friendlyDate}</td></tr>
            <tr><td style="padding: 6px 0; color: #888;">Time</td><td style="padding: 6px 0;">${friendlyTime}</td></tr>
            <tr><td style="padding: 6px 0; color: #888; vertical-align: top;">Message</td><td style="padding: 6px 0;">${booking.message || '(none)'}</td></tr>
            <tr><td style="padding: 6px 0; color: #888;">Booking ID</td><td style="padding: 6px 0; font-family: monospace;">${booking._id}</td></tr>
          </table>
        </div>
      `,
    });
    return { sent: true };
  } catch (err) {
    console.error('[email] Failed to send admin notification:', err.message);
    return { sent: false, reason: err.message };
  }
}

module.exports = {
  getTransporter,
  sendCustomerConfirmation,
  sendAdminNotification,
  isTransporterReady: () => transporterReady,
};
