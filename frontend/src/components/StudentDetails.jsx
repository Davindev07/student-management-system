import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { getStudent } from "../api.js";

function StudentDetails() {
  const { id } = useParams();
  const [student, setStudent] = useState(null);

  useEffect(() => {
    getStudent(id).then((res) => setStudent(res.data));
  }, [id]);

  if (!student) return <p className="muted">Loading...</p>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>{student.name}</h1>
          <p>Roll No {student.rollNo} · Class {student.className}</p>
        </div>
        <Link to={`/edit/${student._id}`} className="btn btn-warning">
          Edit
        </Link>
      </div>

      <div className="card card-pad" style={{ maxWidth: "480px" }}>
        <div className="detail-row">
          <span className="label">Email</span>
          <span className="value">{student.email || "—"}</span>
        </div>
        <div className="detail-row">
          <span className="label">Phone</span>
          <span className="value">{student.phone || "—"}</span>
        </div>
        <div className="detail-row">
          <span className="label">Date of Birth</span>
          <span className="value">{student.dob || "—"}</span>
        </div>
        <div className="detail-row">
          <span className="label">Address</span>
          <span className="value">{student.address || "—"}</span>
        </div>
      </div>

      <div style={{ marginTop: "20px" }}>
        <Link to="/students" className="btn btn-outline">
          ← Back to List
        </Link>
      </div>
    </div>
  );
}

export default StudentDetails;
