# StayScape – Full Stack Stay Booking Platform

StayScape is a full-stack accommodation booking platform where users can explore properties, view property details, and book their preferred stays.

The application is built using React.js, Spring Boot, Java, and MySQL, with secure authentication and online payment integration.

## Features

- **User Authentication:** User signup and login.
- **Property Listings:** Browse available houses and accommodations.
- **Search & Filters:** Find properties based on preferences.
- **Property Details:** View property information, pricing, and details.
- **Host Dashboard:** Add and manage property listings.
- **Admin Dashboard:** Manage users and property listings.
- **Booking Management:** Book properties and view reservations.
- **Online Payments:** Razorpay payment gateway integration.
- **Payment Verification:** Verify payment signatures on the backend.
- **My Bookings:** View booking history.
- **Booking Receipt:** Download booking receipts in PDF format.
- **Email OTP:** Email verification functionality.

## Tech Stack

### Frontend
- React.js
- JavaScript
- HTML5
- CSS3
- Vite

### Backend
- Java
- Spring Boot
- Spring Data JPA
- Spring Security
- REST APIs
- Maven

### Database
- MySQL

### Tools & Integrations
- Git & GitHub
- Postman
- Razorpay
- Gmail SMTP

## Project Structure

```text
StayScape/
├── airbnb-backend/
│   ├── src/
│   ├── pom.xml
│   └── mvnw
│
├── src/
├── public/
├── package.json
└── README.md
```

## Installation & Setup

### 1. Clone the Repository

```bash
git clone https://github.com/ritiksadh57/StayScape.git
cd StayScape
```

### 2. Backend Setup

Navigate to the backend folder:

```bash
cd airbnb-backend
```

Configure your MySQL database and required environment variables in the backend configuration.

Run the Spring Boot application:

```bash
./mvnw spring-boot:run
```

Backend runs on:

```text
http://localhost:8084
```

### 3. Frontend Setup

Open a new terminal in the project root:

```bash
npm install
npm run dev
```

Frontend runs on:

```text
http://localhost:5173
```

## Payment Integration

StayScape uses Razorpay for online payment processing.

- Backend creates payment orders.
- Frontend opens Razorpay Checkout.
- Backend verifies payment signatures.
- Successful payments are associated with bookings.

## Future Enhancements

- Improved property recommendations.
- Enhanced booking management.
- Advanced search and filtering.
- Improved user experience and responsiveness.

## Author

**Ritik Sadh**

B.Tech – Computer Science & Engineering

GitHub: [ritiksadh57](https://github.com/ritiksadh57)

---

⭐ If you find this project interesting, feel free to explore the repository!