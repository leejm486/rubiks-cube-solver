import kociemba

def analyze_string(cube_str):
    print(f"Testing String: {cube_str}")
    try:
        moves = kociemba.solve(cube_str)
        print("SOLVABLE! Solution:", moves)
    except Exception as e:
        print("UNSOLVABLE ERROR (kociemba):", e)

analyze_string("BDRUUDFUULFBURDFRLRLBFFBLBRULULDFBRDLRDBLURFFURDLBDFBD")
