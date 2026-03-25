import kociemba

def analyze_string(cube_str):
    print(f"Testing String: {cube_str}")
    print(f"Length: {len(cube_str)}")
    
    # 1. Kociemba library test
    try:
        moves = kociemba.solve(cube_str)
        print("SOLVABLE! Solution:", moves)
    except Exception as e:
        print("UNSOLVABLE ERROR (kociemba):", e)

# Known solved string
print("--- SOLVED STRING ---")
analyze_string("UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB")

# User's First String
print("\n--- USER STRING 1 ---")
analyze_string("LFULUFDUBDURLRDDUUFRRLFFBBFLRLDDBULFUDRRLBBRDBDFBBFRUL")

# User's Second String
print("\n--- USER STRING 2 ---")
analyze_string("UUUUUUUUURRLLRDLRLBBFFFBDRBFDDLDFBRDLLRBLDRFRFFBLBDFBD")

