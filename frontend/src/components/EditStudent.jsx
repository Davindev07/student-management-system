import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { getStudent, updateStudent } from "../api.js";

function EditStudent() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getStudent(id).then((res) => setForm(res.data));
  }, [id]);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await updateStudent(id, form);
      navigate("/students");
    } catch (err) {
      setError("Failed to update student.");
    }
  };

  if (!form) return <p className="muted">Loading...</p>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Edit Student</h1>
          <p>Update the student's details below</p>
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
            <button type="submit" className="btn btn-warning">
              Update Student
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default EditStudent;
