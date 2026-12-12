import chessImage from "../public/chess.png";
import { useNavigate } from "react-router-dom";
export function Landing() {
  const navigate = useNavigate()
  return (
    <div className="mt-10 px-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-10 items-center">

        <div className="flex justify-center">
          <img
            src={chessImage}
            alt="Chess"
            className="w-full max-w-md h-auto object-contain rounded-2xl"
          />
        </div>

      
        <div className="flex flex-col justify-center">
         <h2 className="text-4xl md:text-5xl font-black text-white!">
          <span className="text-5xl md:text-6xl">Play Chess Online on <br />
                 the #1 Site!</span>
      </h2>

          <h5 className="text-amber-50 text-lg mt-6 leading-relaxed ">
            Join 250+ million players in the world's largest chess community.
          </h5><div className="mt-10">
          <button className="text-white bg-[#CEAE82] w-100 h-15 rounded-2xl" onClick={()=>{
            navigate("/game")
          }}> Get Started</button>
          </div>
        </div>

      </div>
    </div>
  );
}
