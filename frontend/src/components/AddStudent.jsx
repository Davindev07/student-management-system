import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { addStudent } from "../api.js";

const emptyForm = {
  name: "",
  rollNo: "",
  className: "",
  email: "",
  phone: "",
  address: "",
  dob: ""
};

function AddStudent() {
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await addStudent(form);
      navigate("/students");
    } catch (err) {
      setError("Failed to add student. Check that all required fields are filled.");
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Add New Student</h1>
          <p>Enter the student's details below</p>
        </div>
      </div>

      <div className="card card-pad">
        {error && <p className="error-text">{error}</p>}
        <form onSubmit={handleSubmit} className="form-grid">
          <div>
            <label>Full Name *</label>
            <input type="text" name="name" value={form.name} onChange={handleChange} required />
          </div>
          <div>
            <label>Roll No *</label>
            <input type="text" name="rollNo" value={form.rollNo} onChange={handleChange} required />
          </div>
          <div>
            <label>Class *</label>
            <input type="text" name="className" value={form.className} onChange={handleChange} required />
          </div>
          <div>
            <label>Email</label>
            <input type="email" name="email" value={form.email} onChange={handleChange} />
          </div>
          <div>
            <label>Phone</label>
            <input type="text" name="phone" value={form.phone} onChange={handleChange} />
          </div>
          <div>
            <label>Date of Birth</label>
            <input type="date" name="dob" value={form.dob} onChange={handleChange} />
          </div>
          <div className="full">
            <label>Address</label>
            <textarea name="address" value={form.address} onChange={handleChange} />
          </div>
          <div className="full">
            <button type="submit" className="btn btn-primary">
              Save Student
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default AddStudent;
