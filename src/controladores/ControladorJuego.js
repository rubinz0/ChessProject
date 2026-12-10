import { Tablero } from "../modelos/Tablero.js";
import { VistaModal } from "../vistas/VistaModal.js";
import { VistaTablero } from "../vistas/VistaTablero.js";

export class ControladorJuego {
    //Instancia de la pieza
    pieza = null;      
    piezaCoronada = null;  
    //Etiqueta <img> del DOM
    piezaHTML = null;    
    casillaHTML = null;

    movimientosActuales = [];
    parado = false;
    agarreX = 0;
    agarreY = 0;

    //Se activa cuando la pieza esta siendo movida o cumple las condiciones (clic izquierdo pulsado)
    arrastrandoPieza = false;
    //Se activa cuando has clicado una pieza y has movido lo suficiente para considerar arrastre (hay margen humano)
    huboArrastre = false;

    intervaloTiempo = null;

    constructor(tablero, vistaTablero, vistaModal, configuracionPartida) {
        //Modelos y Vistas
        this.tablero = tablero;
        this.vistaTablero = vistaTablero;
        this.vistaModal = vistaModal;


        this.inicializarPartida(configuracionPartida);
        this.vincularEventos();
    }

    //==== Funciones para iniciar el controlador ====

    inicializarPartida(configuracionPartida) {
        //Carga el tablero
        this.vistaTablero.generarTablero();
        this.tablero.cargarDesdeFEN();
        this.vistaTablero.colocarPiezasHTML(this.tablero.tableroDigital);
        
        //Guarda la configuracion de la partida (tiempo, modo...)
        this.tablero.configurarPartida(configuracionPartida);

        //Si el modo es partida y hay tiempo guarda la configuración específica y muestra el reloj
        if(configuracionPartida.modoPartida && configuracionPartida.tiempo) {
            this.tablero.configurarTiempo(configuracionPartida);
            this.vistaTablero.mostrarTiempo(this.tablero.tiempoRestante["blanco"], this.tablero.tiempoRestante["negro"], this.tablero.turno);
            this.iniciarTiempo();
        }else if(configuracionPartida.modoPartida) this.vistaTablero.mostrarTurno(this.tablero.turno);
    }

    vincularEventos() {
        this.vistaTablero.tablero.addEventListener("mousedown", (e) => this.controladorClics(e));        
        //La añadimos al documento porque si se añade a pieza y muevo el raton muy rapido la puede perder
        document.addEventListener("mousemove", (e) => this.moverPieza(e));
        document.addEventListener("mouseup", (e) => this.soltarClic(e));
        this.vistaTablero.vincularListeners(() => {
            this.cambiarModo();
        });

        //Previene de abrir el menu de click derecho mientras mueves
        document.addEventListener("contextmenu", (e) => {
            if (this.piezaHTML) {
                e.preventDefault();
            }
        });
    }

    
    //==== Clicar, mover, arrastrar, soltar ====

    controladorClics(evento){
        //Si la partida esta parada (coronacion) no te deja clicar en el tablero
        if(this.parado) return;

        //Clic izquierdo
        if(evento.button === 0){
            evento.preventDefault();

            this.piezaHTML = this.piezaHTML ? this.piezaHTML : evento.target.closest(".pieza");
   
            this.casillaHTML = evento.target.closest(".casilla");

            console.log(this.casillaHTML)

            //Si tiene una pieza seleccionada y clica una casilla es que ha clicado en la pieza antes (Esta moviendo a esa casilla)
            if (this.pieza && this.casillaHTML) {
                this.soltarPieza(evento);
            }
            //Acaba de clicar en una pieza
            else if(evento.target.closest(".pieza")){ //Si tiene una pieza seleccionada pero no en una casilla es que acaba de clicar en una pieza
                this.clicarPieza(evento);
                
                //Si no hay movimientos posibles borra la casilla ya que no puedes hacer el segundo clic
                if(this.movimientosActuales.length === 0){
                    this.casillaHTML = null;
                    this.piezaHTML = null;
                }
                
            }
            else{ //Si ha clicado en el tablero pero en una coordenada o algo del borde
                this.piezaHTML = null;
                this.casillaHTML = null;
            }
        }

        //Clic derecho
        if (evento.button === 2) {
            //CLIC DERECHO
            return;
        }

    }


    clicarPieza(evento){
        //Si haces click con alguna parte del raton que no sea el clic izquierdo retorna
        if (evento.button !== 0) return;

        //Si la partida esta parada (coronacion) no te deja clicar pieza
        if (this.parado) return;

        evento.preventDefault();

        this.piezaHTML = evento.target.closest(".pieza");
        if (!this.piezaHTML) return;

        const casillaInicioId = this.piezaHTML.parentElement.id;
        this.pieza = this.tablero.tableroDigital[casillaInicioId];
        console.log(this.pieza)

        //Comprobacion del turno (Si hay partida y no es tu turno lo cancela)
        if(this.tablero.modoPartida && this.pieza.color !== this.tablero.turno) {
            this.piezaHTML = null;
            this.pieza = null;
            return
        }

        //Mide distancias con la pieza para agarrarla en el punto exacto (Que no se agarre por el centro siempre)
        const rect = this.piezaHTML.getBoundingClientRect();
        this.agarreX = evento.clientX - rect.left;
        this.agarreY = evento.clientY - rect.top;

        //Procesa toda la logica de los movimientos legales
        this.movimientosActuales = this.tablero.obtenerMovimientosLegales(this.pieza);
        
        //Ilumina las casillas a las que se puede mover
        this.vistaTablero.iluminarCasillasPermitidas(this.movimientosActuales);
    }

    moverPieza(evento) {
        //Cancela el arrastre si no hay una pieza seleccionada
        if (!this.piezaHTML) return;
        //Cancela el arrastre si estas coronando
        if(this.parado) return;

        if(this.arrastrandoPieza){
            //Comprueba si el clic izquierdo esta pulsado (el buttons funciona porque no acaba de pulsar button comprueba que esta pulsado por eso el 1 ya que si pulsas clic derecho seria 0 + 1)
            if((evento.buttons & 1) === 0){
                this.arrastrandoPieza = false;
                this.cancelarArrastre(this.piezaHTML);
                return
            }
        }
        
        //Calcula el margen entre que clicas y mueves (margen humano)
        const dx = Math.abs(evento.clientX - this.inicioX);
        const dy = Math.abs(evento.clientY - this.inicioY);
        //Si supera los 5 piexeles lo marca como arrastre
        if (dx > 4 || dy > 4) {
            this.huboArrastre = true;
        }

        //Si hubo arrastre mueve la pieza
        if(this.huboArrastre){
            const x = evento.clientX - this.agarreX;
            const y = evento.clientY - this.agarreY;

            //La vista asigna los estilos a la pieza para el arrastre (cambia la posicion y "levanta" la pieza en el eje y)
            this.vistaTablero.prepararArrastre(this.piezaHTML, x, y);
            //Pasa los datos a la vista para que arrastre la pieza
            this.vistaTablero.actualizarPosicionArrastre(this.piezaHTML, x, y);
        }
        
    }

    soltarClic(evento) {
        
    }

    async soltarPieza(evento){
        // //Si haces clic con alguna parte del raton que no sea el click izquierdo retorna
        // if (evento.button !== 0) return;

        //Si no hay una pieza agarrada o el juego está bloqueado sale
        if (!this.piezaHTML || this.parado) return;

        //Llama a la vista para obtener la casilla donde suelta la pieza
        let casillaDestinoId = this.vistaTablero.obtenerCasillaDestino(this.piezaHTML, evento);
        //Comprueba que esa casilla existe si no devuelve la pieza y resetea todo
        if(casillaDestinoId != null){
            casillaDestinoId = casillaDestinoId.id;
        }else{
            this.cancelarArrastre(this.piezaHTML);
            return
        }
        //Comprueba si la casilla seleccionada coincide con una casilla valida (Guardada en movimientosActuales)
        const movimientoValido = this.movimientosActuales.find(
            (mov) => mov.casillaDestino === casillaDestinoId
        );

        //Limpia las casillas iluminadas
        this.vistaTablero.limpiarCasillasIluminadas();

        //Si el movimiento es valido se comprueba el tipo de movimiento y se mueve
        if (movimientoValido) {
            //Elimina el jaque en caso de que halla
            this.vistaTablero.limpiarJaque(this.tablero.casillasRey());

            //Captura
            if(movimientoValido.captura){
                this.tablero.registrarCaptura(movimientoValido);
                this.vistaTablero.eliminarPieza(movimientoValido.casillaCaptura);
            }

            //Coronacion
            if (movimientoValido.tipo === "coronacion") {
                //Bloquea el controlador mientras estamos coronando
                this.parado = true;

                //Se abre el modal de coronacion y espera a que elija
                const tipoElegido = await this.vistaModal.abrirModalCoronacion(this.pieza.color);

                //Instancia la pieza coronada
                const nuevaPieza = this.tablero.coronarPeon(tipoElegido, movimientoValido);

                //Transforma la imagen en el DOM
                this.vistaTablero.transformarPiezaCoronada(this.piezaHTML, nuevaPieza);

                //Cierra el modal
                this.vistaModal.cerrarModalCoronacion();

                //Asigna la animacion
                this.vistaTablero.animarCoronacion(this.piezaHTML, movimientoValido.casillaDestino);

                //Cambia la pieza actual por la coronada y cambia el estado para que siga la ejecucion
                this.pieza = nuevaPieza;
                this.parado = false;
            }

            //Enroques
            if (movimientoValido.tipo.split("-")[0] === "enroque") {
                //Mueve la torre dependiendo del lado
                this.tablero.ejecutarEnroqueMemoria(movimientoValido);

                //Guarda los datos para mandarselos a la Vista
                let origenTorre;
                let destinoTorre;
                //La fila la saco del rey que enroca
                if(movimientoValido.tipo.split("-")[1] === "corto"){
                    origenTorre = "h" + movimientoValido.casillaInicio[1];
                    destinoTorre = "f" + movimientoValido.casillaDestino[1];
                }else{
                    origenTorre = "a" + movimientoValido.casillaInicio[1];
                    destinoTorre = "d" + movimientoValido.casillaDestino[1];
                }
                //Mueve las torres del DOM
                this.vistaTablero.moverTorreEnroqueDOM(origenTorre, destinoTorre);
            }



            //Mueve la pieza del Tablero y de la Vista
            this.tablero.moverPieza(this.pieza, casillaDestinoId);
            this.vistaTablero.moverPiezaDOM(this.piezaHTML, casillaDestinoId);
            


            //Si esta en partida cambia el turno
            if (this.tablero.modoPartida) {
                //Sumar incremento
                if(this.tablero.tiempo){
                    const tiempoIncrementado = this.tablero.sumarIntervaloTiempo(this.pieza.color);
                    this.vistaTablero.actualizarTiempo(this.tablero.turno, tiempoIncrementado, false)
                }

                this.cambiarTurno();
                
                //Cambiar el reloj activo
                if(this.tablero.tiempo){
                    this.vistaTablero.actualizarTiempo(this.tablero.turno, this.tablero.tiempoRestante[this.tablero.turno], true);
                }
            }

            //Comprueba si el rival puede mover despues
            const movimientosLegales = this.tablero.hayMovimientosLegales(movimientoValido.pieza.color);

            //Comprueba si el movimiento deja en jaque al rey rival
            let jaque = this.tablero.estaEnJaque(this.pieza.color);

            //Si es jaque marca el rey
            if(jaque){
                this.vistaTablero.marcarJaque(this.tablero.buscarCasillaRey(movimientoValido.pieza.color));

                //Si ademas no puede mover es mate 
                if(!movimientosLegales){
                    this.parado = true;

                    this.vistaModal.abrirModalFinPartida("Mate", movimientoValido.pieza.color);
                    
                    //Añade al movimiento que hay mate
                    movimientoValido.mate = true;
                }
            }else{
                //Si no puede mover pero no hay jaques es ahogado
                if(!movimientosLegales){
                    this.parado = true;
                    this.vistaModal.abrirModalFinPartida("Ahogado");
                }
            }
            //Guarda el movimiento y genera el pgn
            this.tablero.guardarMovimiento(movimientoValido, jaque);
            //Cambiar el pgn si es mate #
            if(movimientoValido.mate) this.tablero.añadirMatePGN();

            //Obtiene el pgn formateado
            let pgn = this.tablero.getPGN();
            //Inserta el pgn
            this.vistaTablero.insertarPGN(pgn);
        } else {
            //Jugada ilegal
            //Vuelve a colocar la pieza en su casilla de inicio sin cambios
            this.vistaTablero.limpiarEstilosPieza(this.piezaHTML);
        }

        //Resetea los valores de controlador
        this.pieza = null;
        this.piezaHTML = null;
        this.movimientosActuales = [];
    }

    //==== Modificar partida ====

    cambiarModo(){
        this.tablero.cambiarModoPartida();
        this.vistaTablero.cambiarModoPartida();
    }

    cambiarTurno(){
        this.tablero.cambiarTurno();
        this.vistaTablero.cambiarTurno();
    }

    //==== Tiempo ====

    iniciarTiempo() {
        //Inicia un intervalo cada 100ms
        this.intervaloTiempo = setInterval(() => {
            //Va restando el tiempo que pasa al turno activo
            const colorActivo = this.tablero.turno;
            let tiempoRestante = this.tablero.restarTiempo(colorActivo);

            //Si el tiempo es 0 o menor para el tiempo lo fija a cero para evitar negativos y lanza el modal de victoria
            if (tiempoRestante <= 0) {
                tiempoRestante = 0;
                this.detenerTiempo();
                this.parado = true;
                const ganador = colorActivo === "blanco" ? "negro" : "blanco";
                this.vistaModal.abrirModalFinPartida("¡Tiempo agotado!", ganador);
            }            
            
            //Actualiza el tiempo despues de restarlo cada 100ms
            this.vistaTablero.actualizarTiempo(colorActivo, tiempoRestante, true);


        }, 100);
    }

    detenerTiempo() {
        if (this.intervaloTiempo) {
            clearInterval(this.intervaloTiempo);
            this.intervaloTiempo = null;
        }
    }

    //==== Utilidades ====

    cancelarArrastre() {
        //Limpia las casillas iluminadas
        this.vistaTablero.limpiarCasillasIluminadas();
        //Vuelve a colocar la pieza en su casilla de inicio sin cambios
        this.vistaTablero.limpiarEstilosPieza(this.piezaHTML);
        //Resetea los valores de controlador
        this.pieza = null;
        this.piezaHTML = null;
        this.movimientosActuales = [];
    }

}