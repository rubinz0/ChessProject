// const_juego = new JuegoController(new Tablero(), new VistaTablero());

// tablero.cargarDesdeFEN()//Posicion inicial
// tablero.cargarDesdeFEN(fenDelUsuario);

// let movimientosPermitidos = this.tablero.obtenerMovimientosLegales(pieza);



//Agarrar click
// this.movimientosActuales = this.tablero.obtenerMovimientosLegales(pieza);
// this.vista.iluminarCasillas(this.movimientosActuales);

//soltar
// const movimientoValido = this.movimientosActuales.find(m => m.casillaDestino === casillaDestino.id);



import { Tablero } from "./modelos/Tablero.js";
import { VistaTablero } from "./vistas/VistaTablero.js";
import { VistaModal } from "./vistas/VistaModal.js";
import { ControladorJuego } from "./controladores/ControladorJuego.js";

const tablero = new Tablero();
const vistaTablero = new VistaTablero();
const vistaModal = new VistaModal();

// const configuracionPartida = {
//     modoPartida: true,
//     tiempo: true,
//     tiempoBlancas: 300,
//     tiempoNegras: 300,
//     incrementoBlancas: 0,
//     incrementoNegras: 0
// }

const partida = document.querySelector("#partida");
const partidaTiempo = document.querySelector("#partida-tiempo");
const editor = document.querySelector("#editor");

partida.addEventListener("click", function(){
    const configuracionPartida = {
        modoPartida: true,
        tiempo: false
    }
    const controlador = new ControladorJuego(tablero, vistaTablero, vistaModal, configuracionPartida);
});

partidaTiempo.addEventListener("click", function(){
    const configuracionPartida = {
        modoPartida: true,
        tiempo: true,
        tiempoBlancas: 12,
        tiempoNegras: 300,
        incrementoBlancas: 0,
        incrementoNegras: 0
    }
    const controlador = new ControladorJuego(tablero, vistaTablero, vistaModal, configuracionPartida);
});

editor.addEventListener("click", function(){
    const configuracionPartida = {
        modoPartida: false
    }
    const controlador = new ControladorJuego(tablero, vistaTablero, vistaModal, configuracionPartida);
});
// const controlador = new ControladorJuego(tablero, vistaTablero, vistaModal, configuracionPartida);