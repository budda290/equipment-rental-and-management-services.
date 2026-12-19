const nodemailer = require('nodemailer');

class Email {
  constructor(user) {
    this.to = user.email;
    this.name = user.name;
  }

  newTransport() {
    const prefix = process.env.NODE_ENV === 'production' ? 'BREVO' : 'MAILTRAP';
    const user = process.env[`${prefix}_USERNAME`];
    const pass = process.env[`${prefix}_PASSWORD`];

    return nodemailer.createTransport({
      host: process.env[`${prefix}_HOST`],
      port: Number(process.env[`${prefix}_PORT`]),
      // Only log in when a username is configured, so a local SMTP server
      // without authentication (e.g. Mailpit/MailHog) also works.
      ...(user ? { auth: { user, pass } } : {})
    });
  }

  async send(subject, text) {
    const mailOptions = {
      from: process.env.EMAIL_FROM,
      to: this.to,
      subject,
      text
    };

    await this.newTransport().sendMail(mailOptions);
  }

  async sendPasswordReset(resetURL) {
    await this.send(
      'Your password reset token (valid for 10 minutes)',
      `Submit a PATCH request to ${resetURL} with your new password and password confirmation.\nIf you did not request this, please ignore this email.`
    );
  }

  async sendBookingApproved(booking) {
    await this.send(
      'Your booking has been approved',
      `Hello ${this.name},\n\nYour booking for the rental period ${booking.startDate.toISOString().slice(0, 10)} to ${booking.endDate.toISOString().slice(0, 10)} has been approved.\n\nBooking ID: ${booking._id}`
    );
  }

  async sendDueDateReminder(booking) {
    await this.send(
      'Equipment return reminder',
      `Hello ${this.name},\n\nThis is a reminder that your rental is due on ${booking.endDate.toISOString().slice(0, 10)}. Please return the equipment on time.\n\nBooking ID: ${booking._id}`
    );
  }

  async sendOverdueAlert(booking) {
    await this.send(
      'Overdue equipment alert',
      `Hello ${this.name},\n\nYour rental for booking ${booking._id} was due on ${booking.endDate.toISOString().slice(0, 10)} and is now overdue. Please return the equipment as soon as possible.`
    );
  }
}

module.exports = Email;
