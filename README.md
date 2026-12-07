# 🏡 StayScape – Stay Booking Platform

**StayScape** is a full-stack stay booking web application that allows users to explore accommodation options, view property details, and book their preferred stays online.

The project is developed using **React.js, Java, Spring Boot, and MySQL**, with features like user authentication, property management, booking management, and Razorpay payment integration.

## 🚀 Key Features

- **User Authentication** – User registration and login.
- **Property Listings** – Explore available houses and accommodations.
- **Search & Filter** – Search properties based on preferences.
- **Property Details** – View property descriptions, pricing, and other details.
- **Host Functionality** – Add and manage property listings.
- **Admin Dashboard** – Manage users and property listings.
- **Booking Management** – Book properties and manage reservations.
- **Razorpay Integration** – Online payment processing.
- **Payment Verification** – Backend payment signature verification.
- **My Bookings** – View booking history.
- **PDF Booking Receipt** – Generate and download booking receipts.
- **Email OTP** – Email verification functionality.

## 🛠️ Technology Stack

| Category | Technologies |
|---|---|
| Frontend | React.js, JavaScript, HTML5, CSS3 |
| Backend | Java, Spring Boot |
| Database | MySQL |
| ORM | Spring Data JPA, Hibernate |
| API | REST APIs |
| Payment Gateway | Razorpay |
| Build Tool | Maven |
| Development Tools | VS Code, Spring Tool Suite, Postman |
| Version Control | Git, GitHub |

## 📁 Project Structure

```text
StayScape/
│
├── airbnb-backend/
│   ├── src/
│   ├── pom.xml
│   └── mvnw
│
├── public/
├── src/
├── package.json
└── README.md
```

## ⚙️ Installation & Setup

### Prerequisites

- Java JDK
- Node.js and npm
- MySQL
- Maven

### 1. Clone the Repository

```bash
git clone https://github.com/ritiksadh57/StayScape.git
cd StayScape
```

### 2. Backend Setup

```bash
cd airbnb-backend
```

Configure your MySQL database connection and required credentials in the backend configuration.

Run the backend:

```bash
./mvnw spring-boot:run
```

Backend URL:

```text
http://localhost:8084
```

### 3. Frontend Setup

Open a new terminal in the project root directory.

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Frontend URL:

```text
http://localhost:5173
```

## 💳 Payment Integration

StayScape integrates the Razorpay payment gateway.

1. Backend creates a payment order.
2. Frontend opens Razorpay Checkout.
3. User completes the payment.
4. Backend verifies the payment signature.
5. Booking and payment details are saved.

*Use your own Razorpay test credentials for local development.*

## 🔐 Configuration & Security

Before running the application:

- Configure your local MySQL database.
- Add your own Razorpay test credentials.
- Configure Gmail SMTP credentials if using email functionality.
- Keep passwords, API secrets, and environment files private.
- Never commit sensitive credentials to GitHub.

## 🔮 Future Improvements

- Advanced property recommendations.
- Improved search and filtering.
- Enhanced booking management.
- More responsive user interface.

## 👨‍💻 Author

**Ritik Sadh**

B.Tech – Computer Science & Engineering

- GitHub: [@ritiksadh57](https://github.com/ritiksadh57)

---

⭐ **If you like this project, consider giving it a star!**
