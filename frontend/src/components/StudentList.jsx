import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getStudents, deleteStudent } from "../api.js";

function StudentList() {
  const [students, setStudents] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadStudents = async () => {
    try {
      setLoading(true);
      const res = await getStudents();
      setStudents(res.data);
      setError("");
    } catch (err) {
      setError("Could not load students. Is the backend server running?");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStudents();
  }, []);

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this student?")) return;
    await deleteStudent(id);
    loadStudents();
  };

  const filtered = students.filter(
    (s) =>
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.rollNo.toLowerCase().includes(search.toLowerCase()) ||
      s.className.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>All Students</h1>
          <p>{students.length} student{students.length !== 1 ? "s" : ""} total</p>
        </div>
        <Link to="/add" className="btn btn-primary">
          + Add Student
        </Link>
      </div>

      <input
        type="text"
        className="search-input"
        placeholder="Search by name, roll no, or class..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      {loading && <p className="muted">Loading...</p>}
      {error && <p className="error-text">{error}</p>}

      {!loading && !error && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Roll No</th>
                <th>Class</th>
                <th>Email</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td colSpan="5">
                    <div className="empty-state">No students found.</div>
                  </td>
                </tr>
              )}
              {filtered.map((s) => (
                <tr key={s._id}>
                  <td>{s.name}</td>
                  <td>{s.rollNo}</td>
                  <td>{s.className}</td>
                  <td>{s.email}</td>
                  <td>
                    <div className="actions-cell">
                      <Link to={`/student/${s._id}`} className="btn btn-sm btn-info">
                        View
                      </Link>
                      <Link to={`/edit/${s._id}`} className="btn btn-sm btn-warning">
                        Edit
                      </Link>
                      <button className="btn btn-sm btn-danger" onClick={() => handleDelete(s._id)}>
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default StudentList;
