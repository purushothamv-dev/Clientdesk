# ClientDesk
A client and invoice tracker for freelancers. Track leads, raise invoices in rupees and see what is still to be collected.

## Features
- Sign up and sign in (scrypt password hashing, signed expiring tokens)
- Client pipeline: lead, contacted, active, closed
- Invoices with due dates and payment status
- Each user's data is isolated, with a test for it
- GitHub Actions runs the tests on every push

## Stack
Node.js 22.13+, Express, built-in SQLite, plain JavaScript.

## Run
    npm install
    npm start        # http://localhost:3000
    npm test

Set `SECRET` to keep users signed in across server restarts.

## Ideas for next
PDF invoices, overdue reminders, rate limiting on login.
