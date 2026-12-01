import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import Markets from './pages/Markets';
// import Orders from './pages/Orders';
// import Login from './pages/Login';
//import TickerBar from './components/TickerBar';
import Navigation from './components/Navigation';

function App() {
  return (
    <>
      {/* <TickerBar /> */}

      <Router>
        <div className="flex min-h-screen bg-gray-100">

          <Navigation />
          <div className="flex-1 p-1">
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/markets" element={<Markets />} />
              {/* 
            <Route path="/orders" element={<Orders />} />
            <Route path="/login" element={<Login />} /> */}

            </Routes>
          </div>
        </div>
      </Router>
    </>
  );
}

export default App;
