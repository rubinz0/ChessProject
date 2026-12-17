import { Tablero } from "../modelos/Tablero.js";
import { VistaModal } from "../vistas/VistaModal.js";
import { VistaTablero } from "../vistas/VistaTablero.js";
import { Bot } from "../modelos/Bot.js";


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
    //Sirve para detectar cuando el intervalo esta activado o desactivado
    intervaloTiempo = null;

    //Instancia 
    bot;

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
        }else if(configuracionPartida.modoPartida) {
            this.tablero.configurarBot(configuracionPartida);
            if(configuracionPartida.bot) this.bot = new Bot();
            this.vistaTablero.mostrarTurno(this.tablero.turno);
        }
    }

    vincularEventos() {
        this.vistaTablero.tablero.addEventListener("mousedown", (e) => this.controladorClics(e));      
        //SE PUEDE QUITAR, Si haces clic en TODO el documento teniendo una pieza seleccionada te limpia los estilos
        document.addEventListener("mousedown", (evento) => {
            if (this.pieza && !this.vistaTablero.tablero.contains(evento.target)) {
                this.cancelarArrastre();
            }
        });  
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
        //Clic izquierdo
        if(evento.button === 0){
            //Si la partida esta parada (coronacion) no te deja clicar ¡¡Piezas!! en el tablero
            if(this.parado) return;
            //Si el bot esta "pensando" o moviendo se bloquea al usuario
            if(turnoBot) return;

            evento.preventDefault();

            //Casilla sobre la que se ha clicado (Independientemente de si se clica la casilla o su pieza)
            const casillaClicada = evento.target.closest(".casilla");
            //Si existe la casilla asigna su id a casillaClicadaId
            const casillaClicadaId = casillaClicada ? casillaClicada.id : null;

            //Si hay una pieza seleccionada y hace un segundo clic en una casilla o pieza (Modo dos clics)
            if(this.pieza && casillaClicadaId){
                //Si clicas sobre la misma pieza se deselecciona
                if (evento.target === this.piezaHTML) {
                    this.cancelarArrastre(this.piezaHTML);
                    return;
                }

                //Calcula si alguna casilla de movimientosActuales tiene el id de la casilla destino (Si es legal)
                const esDestinoValido = this.movimientosActuales.some(
                    (mov) => mov.casillaDestino === casillaClicadaId
                );

                //Si clicas sobre una casilla valida desmarca la pieza y la suelta en el destino
                if (esDestinoValido) {
                    this.vistaTablero.desmarcarPiezaSeleccionada(this.piezaHTML);
                    this.soltarPieza(evento, casillaClicadaId);
                    return;
                }
            }

            //==== Movimientos no validos (Ilegales o cambios de pieza + 1ª seleccion) ====

            //Si clicas sobre una pieza (Cambiar de pieza o seleccion desde cero)
            if (evento.target.classList.contains("pieza")) {
                //Si clicas en una pieza diferente a la que tenias clicada (Hay que borrar los datos de la anterior) solo si habias clicado una pieza antes
                if (this.piezaHTML && evento.target !== this.piezaHTML) {
                    this.cancelarArrastre(this.piezaHTML);
                }
                this.clicarPieza(evento);
                return;
            }

            //Si el segundo clic lo quieres hacer en una casilla no valida (Si fuese valida hubiese entrado en el primer return)
            if (this.pieza) {
                this.cancelarArrastre(this.piezaHTML);
            }
        }

        //Clic derecho
        if (evento.button === 2) {
            //CLIC DERECHO
            return;
        }

    }


    clicarPieza(evento){
        //Asigna el elemento html de la pieza
        this.piezaHTML = evento.target;

        //Obtiene el id de la casilla (Se puede quitar y pasar a la función el id de ates??)
        const casillaInicioId = this.piezaHTML.parentElement.id;
        this.pieza = this.tablero.tableroDigital[casillaInicioId];

        //Comprobacion del turno (Si hay partida y no es tu turno lo cancela)
        if(this.tablero.modoPartida && this.pieza.color !== this.tablero.turno) {
            this.piezaHTML = null;
            this.pieza = null;
            return
        }

        //Pone el valor incicial de la variable que se usan luego
        this.arrastrandoPieza = true;
        this.huboArrastre = false;
        this.inicioX = evento.clientX;
        this.inicioY = evento.clientY;

        //Mide distancias con la pieza para agarrarla en el punto exacto (Que no se agarre por el centro siempre)
        const rect = this.piezaHTML.getBoundingClientRect();
        this.agarreX = evento.clientX - rect.left;
        this.agarreY = evento.clientY - rect.top;

        //Procesa toda la logica de los movimientos legales
        this.movimientosActuales = this.tablero.obtenerMovimientosLegales(this.pieza);
        
        //Ilumina las casillas a las que se puede mover
        this.vistaTablero.iluminarCasillasPermitidas(this.movimientosActuales);

        //Marca la pieza seleccionada
        this.vistaTablero.marcarPiezaSeleccionada(this.piezaHTML);
    }


    moverPieza(evento) {
        //Cancela el arrastre si no hay una pieza seleccionada
        if (!this.piezaHTML) return;
        //Cancela el arrastre si estas coronando
        if(this.parado) return;
        //Cancela si no se esta arrastrando la pieza (Si se ha soltado el clic)
        if(!this.arrastrandoPieza) return
        
        //Comprueba si el clic izquierdo esta pulsado (el buttons funciona porque no acaba de pulsar button comprueba que esta pulsado por eso el 1 ya que si pulsas clic derecho seria 0 + 1)
        if ((evento.buttons & 1) === 0) {
            this.arrastrandoPieza = false;
            this.cancelarArrastre(this.piezaHTML);
            return
        }
        
        
        //Calcula el margen entre que clicas y mueves (margen humano)
        const dx = Math.abs(evento.clientX - this.inicioX);
        const dy = Math.abs(evento.clientY - this.inicioY);
        //Si supera los 5 piexeles lo marca como arrastre
        if ((dx > 4 || dy > 4) && !this.huboArrastre) {
            this.vistaTablero.desmarcarPiezaSeleccionada(this.piezaHTML);
            this.huboArrastre = true;
            const x = evento.clientX - this.agarreX;
            const y = evento.clientY - this.agarreY;
            //La vista asigna los estilos a la pieza para el arrastre (cambia la posicion y "levanta" la pieza en el eje y)
            this.vistaTablero.prepararArrastre(this.piezaHTML, x, y);
        }

        //Si hubo arrastre mueve la pieza
        if(this.huboArrastre){
            const x = evento.clientX - this.agarreX;
            const y = evento.clientY - this.agarreY;

            //Pasa los datos a la vista para que arrastre la pieza
            this.vistaTablero.actualizarPosicionArrastre(this.piezaHTML, x, y);
        }
        
    }

    async soltarClic(evento) {
        //Si no hay una pieza agarrada o el juego está bloqueado sale
        if (!this.piezaHTML || this.parado) return;

        this.arrastrandoPieza = false;
        //Si no hubo arrastre es porque lo selecciono (doble clic)
        if(!this.huboArrastre) return;
        this.huboArrastre = false;
        this.vistaTablero.desmarcarPiezaSeleccionada(this.piezaHTML);
        this.vistaTablero.limpiarEstilosPieza(this.piezaHTML);
        await this.soltarPieza(evento);
    }

    //Cuando sueltas la pieza si no le pasas la casilla destino la calcula (Modo arrastre)
    async soltarPieza(evento, casillaDestinoId = null){
        //Detecta que la casilla destino es null (no se la has pasado)
        if (!casillaDestinoId) {
            //Calcula la casilla destino
            const divCasilla = this.vistaTablero.obtenerCasillaDestino(this.piezaHTML, evento);
            //Si no existe el div es que soltaste fuera de tablero
            if (!divCasilla) {
                this.cancelarArrastre(this.piezaHTML);
                return;
            }
            //Si soltaste dentro guarda el id
            casillaDestinoId = divCasilla.id;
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

            //Si la partida es contra un bot
            if(this.tablero.modoBot && !this.tablero.turnoBot){
                this.tablero.turnoBot = true;
                setTimeout(500);
            }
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
        //Si has hecho un clic y vuelves a hacer otro desmarca la pieza
        this.vistaTablero.desmarcarPiezaSeleccionada(this.piezaHTML);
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