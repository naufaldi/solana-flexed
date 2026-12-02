import { BrowserRouter, Route, Routes } from "react-router"
import { CardPage } from "./pages/CardPage.tsx"
import { Landing } from "./pages/Landing.tsx"

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/card/:address" element={<CardPage />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
