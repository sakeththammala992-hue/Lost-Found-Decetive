import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let cachedTransporter = null;

function getTransporter() {
  if (!env.smtpHost || !env.smtpUser || !env.smtpPass) {
    return null;
  }
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpPort === 465,
      auth: {
        user: env.smtpUser,
        pass: env.smtpPass,
      },
    });
  }
  return cachedTransporter;
}

export async function sendEmailNotification({ to, subject, text, html }) {
  const transporter = getTransporter();
  if (!transporter) {
    return { sent: false, status: 'not_configured' };
  }

  try {
    await transporter.sendMail({
      from: env.smtpFrom,
      to,
      subject,
      text,
      html,
    });
    return { sent: true, status: 'sent' };
  } catch (err) {
    console.warn('Email dispatch failed:', err.message);
    return { sent: false, status: 'failed', error: err.message };
  }
}
