/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend:{
  colors:{
    primary:"#2563EB",
    success:"#22C55E",
    warning:"#F59E0B",
    danger:"#EF4444",
    background:"#F8FAFC",
    card:"#FFFFFF"
  },

  borderRadius:{
    xl:"16px",
    "2xl":"20px"
  },

  boxShadow:{
    card:"0 8px 25px rgba(15,23,42,.08)"
  }
},
  },
  plugins: [],
};
