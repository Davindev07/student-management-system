import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getStudents } from "../api.js";

function Dashboard() {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getStudents()
      .then((res) => setStudents(res.data))
      .catch(() => setError("Could not load data. Is the backend server running?"))
      .finally(() => setLoading(false));
  }, []);

  const totalStudents = students.length;
  const totalClasses = new Set(students.map((s) => s.className)).size;
  const recent = students.slice(0, 5);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p>Overview of your student records</p>
        </div>
        <Link to="/add" className="btn btn-primary">
          + Add Student
        </Link>
      </div>

      {error && <p className="error-text">{error}</p>}

      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-label">Total Students</div>
          <div className="stat-value">{loading ? "—" : totalStudents}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Classes</div>
          <div className="stat-value">{loading ? "—" : totalClasses}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Last Added</div>
          <div className="stat-value" style={{ fontSize: "16px" }}>
            {loading ? "—" : recent[0] ? recent[0].name : "No students yet"}
          </div>
        </div>
      </div>

      <div className="card card-pad">
        <h3 style={{ marginBottom: "16px" }}>Recently Added</h3>
        {loading && <p className="muted">Loading...</p>}
        {!loading && recent.length === 0 && (
          <div className="empty-state">
            No students yet. <Link to="/add">Add your first student</Link>.
          </div>
        )}
        {!loading && recent.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Roll No</th>
                  <th>Class</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {recent.map((s) => (
                  <tr key={s._id}>
                    <td>{s.name}</td>
                    <td>{s.rollNo}</td>
                    <td>{s.className}</td>
                    <td>
                      <Link to={`/student/${s._id}`} className="btn btn-sm btn-info">
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default Dashboard;
