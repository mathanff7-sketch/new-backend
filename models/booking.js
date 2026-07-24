// models/Booking.js
//
// Defines the shape of a "booking" document in MongoDB. The fields below map
// 1:1 to the fields collected by the booking form in the website's footer
// (#bookingForm): name, phone, email, service, date, time, message.
//
// `status` and the timestamps are not sent by the frontend — they're added
// server-side so the business can track and manage bookings over time.

const mongoose = require('mongoose');

// Must match the <option> values in the frontend's <select id="service">
// exactly, since that's the raw string the browser sends us.
const SERVICE_OPTIONS = [
  'Bridal Makeup',
  'Party Makeup',
  'HD Makeup',
  'Mehendhi',
  'Hair Style',
];

const STATUS_OPTIONS = ['pending', 'confirmed', 'cancelled', 'completed'];

const bookingSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      trim: true,
      lowercase: true,
    },
    service: {
      type: String,
      required: [true, 'Service is required'],
      enum: {
        values: SERVICE_OPTIONS,
        message: 'Service must be one of: ' + SERVICE_OPTIONS.join(', '),
      },
    },
    // Stored as the raw "YYYY-MM-DD" string from <input type="date"> rather
    // than a Date object. This sidesteps timezone-shifting bugs (a Date
    // built from just a calendar day can silently roll to the previous/next
    // day depending on server timezone) and keeps exact-match slot lookups
    // (see bookingController.checkSlotConflict) simple and unambiguous.
    date: {
      type: String,
      required: [true, 'Date is required'],
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'],
    },
    // Raw "HH:MM" (24-hour) string from <input type="time">.
    time: {
      type: String,
      required: [true, 'Time is required'],
      match: [/^([01]\d|2[0-3]):([0-5]\d)$/, 'Time must be in HH:MM format'],
    },
    message: {
      type: String,
      trim: true,
      maxlength: [1000, 'Message cannot exceed 1000 characters'],
      default: '',
    },
    status: {
      type: String,
      enum: STATUS_OPTIONS,
      default: 'pending',
    },
  },
  {
    timestamps: true, // adds createdAt / updatedAt automatically
  }
);

// Speeds up both the double-booking check (exact date+time lookup) and the
// admin dashboard's default "upcoming bookings" listing.
bookingSchema.index({ date: 1, time: 1 });

bookingSchema.statics.SERVICE_OPTIONS = SERVICE_OPTIONS;
bookingSchema.statics.STATUS_OPTIONS = STATUS_OPTIONS;

module.exports = mongoose.model('Booking', bookingSchema);
