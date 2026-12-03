namespace ProyectoDisco.Api.Common;

// Limitador de ritmo genérico: garantiza un intervalo mínimo entre dos peticiones consecutivas.
// Cada servicio externo hereda de esta clase para tener SU PROPIO limitador independiente
// (así MusicBrainz y Discogs no se bloquean entre sí).
public abstract class MinIntervalRateLimiter(TimeSpan minInterval)
{
    // SemaphoreSlim(1,1) funciona como un cerrojo asíncrono: solo una petición a la vez calcula
    // y espera su turno; las demás esperan en cola (sin bloquear hilos) hasta que se libere.
    private readonly SemaphoreSlim _gate = new(1, 1);
    private long _lastCallTicks = long.MinValue; // Marca de tiempo (Stopwatch) de la última petición concedida

    public async Task WaitForTurnAsync(CancellationToken ct)
    {
        // Si el CancellationToken se cancela mientras esperamos, se lanza OperationCanceledException
        // en lugar de quedarse esperando para siempre.
        await _gate.WaitAsync(ct);
        try
        {
            if (_lastCallTicks != long.MinValue)
            {
                var remaining = minInterval - System.Diagnostics.Stopwatch.GetElapsedTime(_lastCallTicks);
                if (remaining > TimeSpan.Zero)
                {
                    await Task.Delay(remaining, ct);
                }
            }
            // Se anota el instante en que se concede el turno (después de esperar).
            _lastCallTicks = System.Diagnostics.Stopwatch.GetTimestamp();
        }
        finally
        {
            _gate.Release();
        }
    }
}
