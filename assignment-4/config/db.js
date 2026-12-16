const mongoose = require('mongoose');
const config = require('config');

async function connectDB() {
  const mongoURI = config.get('mongoURI');
  await mongoose.connect(mongoURI);
  console.log('MongoDB connected successfully');
  return mongoose.connection;
}

module.exports = connectDB;
