import time

def get_timestamp_in_deciseconds():
    # Get the current time in seconds (float with milliseconds)
    current_time = time.time()

    # Multiply by 10 to shift decimal one place, then convert to integer
    timestamp = int(current_time * 10)
    return timestamp