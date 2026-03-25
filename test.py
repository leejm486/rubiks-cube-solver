import kociemba
try:
    moves = kociemba.solve('LFULUFDUBDURLRDDUUFRRLFFBBFLRLDDBULFUDRRLBBRDBDFBBFRUL')
    print("SUCCESS:", moves)
except Exception as e:
    print("ERROR:", str(e))
