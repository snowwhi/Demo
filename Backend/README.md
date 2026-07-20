# demo – Express REST API + MySQL (Native)

A production-ready backend project scaffolded with [create-jaimeet-app](https://www.npmjs.com/package/create-jaimeet-app).

## 📁 Folder Structure

```
├── config/           # Configuration files
├── connections/      # Database connection
├── middlewares/      # Express middlewares
├── models/           # Database models (create your own)
├── routes/           # API routes
├── .env.example      # Environment template
├── .gitignore        # Git ignore rules
├── index.js          # Entry point
└── package.json      # Dependencies
```

## ⚙️ Environment Setup

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```

2. Update the `.env` file with your configuration:
   - `DB_HOST`: MySQL host (e.g., localhost)
   - `DB_USER`: MySQL username
   - `DB_PASSWORD`: MySQL password
   - `DB_NAME`: Database name

## 🚀 Getting Started

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Start production server
npm start
```

The server will start on `http://localhost:3000`


## 📝 Where to Add Your Code

- **Routes/Resolvers**: `routes/` folder
- **Middlewares**: `middlewares/` folder
- **Database Connection**: `connections/` folder
- **Configuration**: `config/` folder

## ❓ Why no database models included?

This project intentionally does not include models or schemas.
This allows you to design your database freely based on your application needs.

## 📦 Installed Dependencies

- express
- cors
- dotenv
- nodemon (dev)
- mysql2

## 🔗 Helpful Links

- [Express.js Documentation](https://expressjs.com/)
- [mysql2 Documentation](https://github.com/sidorares/node-mysql2)

---

Made with ❤️ using [create-jaimeet-app](https://www.npmjs.com/package/create-jaimeet-app)
