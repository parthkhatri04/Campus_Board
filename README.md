# IIIT NR Campus Board

A centralized campus management and information platform designed to make campus communication, event discovery, announcements, and student services easier to access.

## 🌐 Live Demo

[Visit IIIT NR Campus Board](https://campus-board-4dbe.onrender.com)

## ✨ Features

- **Campus Announcements:** Access important campus updates and notices.
- **Events:** View campus events and activities.
- **Clubs:** Explore campus clubs and their activities.
- **Staff Portal:** Dedicated access for staff members.
- **Student Services:** Centralized access to useful campus information.
- **Authentication:** Login-based access to protected features.
- **Responsive Interface:** Designed for convenient access across devices.

## 🛠️ Tech Stack

- **Frontend:** HTML, CSS, JavaScript
- **Backend:** Node.js, Express.js
- **Database:** SQLite
- **Authentication:** JSON Web Tokens (JWT)

## 📁 Project Structure

```text
IIIT-NR-Campus-Board/
├── backend/
│   ├── server.js
│   ├── package.json
│   └── ...
├── frontend/
│   └── ...
├── .gitignore
└── README.md
```

## 🚀 Run Locally

### Prerequisites

- Node.js
- npm
- Git

### 1. Clone the repository

```bash
git clone https://github.com/parthkhatri04/Campus_Board.git
cd Campus_Board
```

### 2. Install backend dependencies

```bash
cd backend
npm install
```

### 3. Configure environment variables

Configure the required environment variables before starting the backend.

For production deployments, set a strong `JWT_SECRET` through your hosting provider's environment settings. Never commit real secrets or `.env` files.

### 4. Start the backend

```bash
npm start
```

Follow the project's frontend setup instructions if additional frontend dependencies or a separate frontend server are required.

## 🔐 Security Notes

- Never commit passwords, API keys, JWT secrets, or database files.
- Use environment variables for sensitive configuration.
- Use strong credentials for production accounts.
- Do not publish private student or staff information.

## 👨‍💻 Developer

Developed as a campus-focused software project for IIIT NR.

## 📄 License

No license has currently been specified. All rights are reserved by the copyright holder unless a license is added.