const mongoose = require("mongoose");

const studentSchema = new mongoose.Schema({
  name: { type: String, required: true },
  rollNo: { type: String, required: true },
  className: { type: String, required: true },
  email: { type: String },
  phone: { type: String },
  address: { type: String },
  dob: { type: String },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model("Student", studentSchema);
