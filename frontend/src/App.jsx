import { Routes, Route, NavLink } from "react-router-dom";
import Dashboard from "./components/Dashboard.jsx";
import StudentList from "./components/StudentList.jsx";
import AddStudent from "./components/AddStudent.jsx";
import EditStudent from "./components/EditStudent.jsx";
import StudentDetails from "./components/StudentDetails.jsx";
import { useTheme } from "./context/ThemeContext.jsx";

function App() {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="app-shell">
      <nav className="navbar">
        <NavLink to="/" className="navbar-brand">
          <span className="logo-mark">SM</span>
          Student Management
        </NavLink>

        <div className="navbar-links">
          <NavLink to="/" end className={({ isActive }) => "nav-link" + (isActive ? " active" : "")}>
            Dashboard
          </NavLink>
          <NavLink to="/students" className={({ isActive }) => "nav-link" + (isActive ? " active" : "")}>
            Students
          </NavLink>
          <NavLink to="/add" className="btn btn-primary btn-sm">
            + Add Student
          </NavLink>
          <button className="theme-toggle" onClick={toggleTheme} title="Toggle dark mode">
            {theme === "light" ? "🌙" : "☀️"}
          </button>
        </div>
      </nav>

      <div className="page">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/students" element={<StudentList />} />
          <Route path="/add" element={<AddStudent />} />
          <Route path="/edit/:id" element={<EditStudent />} />
          <Route path="/student/:id" element={<StudentDetails />} />
        </Routes>
      </div>
    </div>
  );
}

export default App;
