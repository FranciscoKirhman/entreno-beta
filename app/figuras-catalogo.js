// Figuras exportadas desde la galería de revisión. Las claves coinciden con el banco de ejercicios.
const figuras = {
  prensa: {"principal": "Cuádriceps, Glúteos", "secundario": "Aductores, Isquiotibiales", "detalle": "Pliegue inguinal y apoyo de ambos pies en el carro"},
  swing_kettlebell: {"principal": "Glúteos, Isquiotibiales", "secundario": "Abdominales, Erectores espinales, Antebrazos", "detalle": "Paso de la pesa entre los muslos"},
  rueda_abdominal: {"principal": "Abdominales", "secundario": "Deltoides, Dorsales y espalda media, Tríceps, Oblicuos", "detalle": "Contacto entre rueda, manos y suelo"},
  fondos_asistidos: {"principal": "Pectoral mayor, Tríceps", "secundario": "Deltoides", "detalle": "Separación entre barras y apoyo móvil"},
  aductora: {"principal": "Aductores", "secundario": "", "detalle": "Apertura de cadera y contacto con almohadillas"},
  aperturas_maquina: {"principal": "Pectoral mayor", "secundario": "Deltoides", "detalle": "Cierre de brazos y recorrido de las palancas"},
  giro_polea: {"principal": "Oblicuos", "secundario": "Abdominales", "detalle": "Rotación relativa del tórax y la pelvis"},
  zancada_cruzada: {"principal": "Glúteos, Cuádriceps", "secundario": "Aductores, Abdominales", "detalle": "Cruce de piernas sin penetración"},
  jalon_un_brazo: {"principal": "Dorsales y espalda media", "secundario": "Bíceps, Antebrazos", "detalle": "Tracción unilateral y continuidad del cable"},
  plancha_lateral_elevacion: {"principal": "Oblicuos", "secundario": "Abdominales, Glúteos, Deltoides", "detalle": "Apoyo lateral y descenso de la pelvis"},
  sentadilla_corporal: {"principal": "Cuádriceps, Glúteos", "secundario": "Aductores, Abdominales", "detalle": "Flexión de cadera y rodillas en el punto bajo; posición de los talones."},
  curl_mancuernas: {"principal": "Bíceps", "secundario": "Antebrazos", "detalle": "Orientación de muñecas y codos al subir y bajar las mancuernas."},
  crunch_bicicleta: {"principal": "Abdominales, Oblicuos", "secundario": "", "detalle": "Alternancia de rodilla y codo opuestos, extensión de la pierna libre."},
  elevaciones_frontales: {"principal": "Deltoides", "secundario": "Trapecio, Pectoral mayor", "detalle": "Altura de las manos y distancia de las pesas respecto a los muslos.", "pendiente": true},
  saltos_tijera: {"principal": "Gemelos y sóleo, Cuádriceps, Glúteos", "secundario": "Deltoides, Abdominales, Aductores", "detalle": "Coordinación entre la apertura de las piernas y la elevación de los brazos."},
  flexiones: {"principal": "Pectoral mayor", "secundario": "Tríceps, Deltoides, Abdominales", "detalle": "Recorrido del pecho y alineación del tronco entre ambos apoyos."},
  abdominal_completo: {"principal": "Abdominales", "secundario": "", "detalle": "Transición desde el suelo hasta la posición sentada y apoyo de los pies."},
  peso_muerto_rumano_barra: {"principal": "Isquiotibiales, Glúteos", "secundario": "Abdominales, Erectores espinales, Antebrazos", "detalle": "Distancia entre barra y muslos al llevar la cadera hacia atrás."},
  sentadilla_goblet: {"principal": "Cuádriceps, Glúteos", "secundario": "Abdominales, Erectores espinales, Aductores", "detalle": "Mancuerna vertical junto al pecho durante toda la sentadilla."},
  puente_gluteo: {"principal": "Glúteos", "secundario": "Isquiotibiales, Abdominales", "detalle": "Pies apoyados mientras la pelvis sube y baja."},
  remo_barra: {"principal": "Dorsales y espalda media", "secundario": "Bíceps, Deltoides, Trapecio, Antebrazos", "detalle": "Trayectoria de la barra hacia el abdomen."},
  press_banca_mancuernas: {"principal": "Pectoral mayor", "secundario": "Tríceps, Deltoides", "detalle": "Separación de ambas mancuernas y orientación de los codos."},
  press_inclinado_mancuernas: {"principal": "Pectoral mayor", "secundario": "Deltoides, Tríceps", "detalle": "Apoyo de la espalda sobre el banco inclinado."},
  fondos_triceps: {"principal": "Tríceps", "secundario": "Pectoral mayor, Deltoides", "detalle": "Manos fijas sobre las barras paralelas."},
  flexiones_inclinadas: {"principal": "Pectoral mayor", "secundario": "Tríceps, Deltoides, Abdominales", "detalle": "Apoyo de ambas manos en el banco durante la flexión."},
  plancha: {"principal": "Abdominales", "secundario": "Oblicuos, Glúteos, Deltoides", "detalle": "Apoyo de antebrazos y puntas de los pies durante la respiración."},
  extension_cuadriceps: {"principal": "Cuádriceps", "secundario": "", "detalle": "Rodillo frente a la pierna y extensión de rodilla."},
  abductora: {"principal": "Glúteos", "secundario": "", "detalle": "Separa los muslos desde la cadera y sigue con la vista las almohadillas exteriores.", "pendiente": true},
  posterior_maquina: {"principal": "Deltoides", "secundario": "Dorsales y espalda media, Trapecio", "detalle": "Abre los brazos manteniendo el pecho apoyado y los codos levemente flexionados."},
  curl_femoral_sentado: {"principal": "Isquiotibiales", "secundario": "", "detalle": "Distingue el rodillo que sujeta los muslos del que acompaña los tobillos."},
  bulgara: {"principal": "Cuádriceps, Glúteos", "secundario": "", "detalle": "Sigue el empeine trasero y el apoyo del pie delantero durante la bajada."},
  step_up: {"principal": "Cuádriceps, Glúteos", "secundario": "", "detalle": "Mira cuál pie impulsa la subida y cuál acompaña hasta el cajón."},
  sentadilla_mancuernas: {"principal": "Cuádriceps, Glúteos", "secundario": "Aductores, Abdominales", "detalle": "Observa el espacio entre las dos mancuernas y la parte externa de los muslos."},
  plancha_rodillas: {"principal": "Abdominales", "secundario": "", "detalle": "Observa la línea entre la cabeza, la pelvis y las rodillas al respirar.", "pendiente": true},
  elevacion_rodillas_suelo: {"principal": "Abdominales", "secundario": "", "detalle": "Fíjate en cómo se doblan las rodillas al acercar los muslos."},
  elevacion_piernas_suelo: {"principal": "Abdominales", "secundario": "", "detalle": "Sigue el arco de los talones con las rodillas casi extendidas."},
  separacion_banda: {"principal": "Deltoides, Dorsales y espalda media", "secundario": "Trapecio", "detalle": "Comprueba que la banda se alarga entre las manos y que el tronco permanece quieto.", "pendiente": true},
  prensa_unilateral: {
    "principal": "Cuádriceps, Glúteos",
    "secundario": "Aductores, Isquiotibiales",
    "detalle": "Observa cuál pie empuja la plataforma y cuál queda en el apoyo fijo. La pelvis mantiene el contacto con el asiento.",
    "guia": {
      "preparacion": "Ajusta el respaldo, apoya la pelvis y toma las asas laterales. Esta figura muestra una prensa inclinada con un apoyo independiente para el pie libre. El pie que empuja queda entero sobre la plataforma móvil.",
      "agarre": "Mantén las manos en las asas laterales del asiento. Comprueba que queden quietas mientras el carro sube.",
      "movimiento": "Extiende la cadera y la rodilla de una pierna para alejar el carro sobre las guías. Los cuádriceps extienden la rodilla y el glúteo contribuye a la extensión de cadera. La rodilla sigue la dirección del pie.",
      "retorno": "Flexiona la pierna de trabajo dejando que el carro se acerque lentamente. El talón se mantiene apoyado y la pelvis conserva su orientación al cambiar de sentido.",
      "fuente": "https://www.nasm.org/resource-center/exercise-library/leg-press"
    }
  },
  sentadilla_hack: {
    "principal": "Cuádriceps, Glúteos",
    "secundario": "Aductores",
    "detalle": "Los pies siguen en la plataforma mientras hombros, pelvis y respaldo bajan juntos por las guías.",
    "guia": {
      "preparacion": "Apoya los pies sobre la plataforma inclinada, acomoda la espalda en el respaldo y coloca ambos hombros bajo las almohadillas. Las manos toman las asas del carro.",
      "agarre": "Rodea las asas junto a los hombros. Las manos suben y bajan con el respaldo.",
      "movimiento": "Flexiona rodillas y caderas acompañando el carro. Los cuádriceps y glúteos controlan el descenso. En el punto bajo todavía se ve el contacto de ambos talones con la plataforma.",
      "retorno": "Empuja la plataforma y extiende las piernas hasta recuperar la posición alta. La espalda y las almohadillas suben por el mismo par de rieles.",
      "fuente": "https://www.strengthlog.com/hack-squat-machine/"
    }
  },
  remo_landmine: {
    "principal": "Dorsales y espalda media",
    "secundario": "Bíceps, Antebrazos, Erectores espinales",
    "detalle": "Sigue el disco desde el anclaje hasta las manos. Describe un arco mientras el torso conserva su inclinación.",
    "guia": {
      "preparacion": "Colócate a horcajadas sobre una barra fijada al suelo por un extremo. Toma el agarre estrecho junto al extremo cargado, flexiona un poco las rodillas e inclina el tronco desde la cadera.",
      "agarre": "Toma las dos empuñaduras con las palmas enfrentadas. Ambas manos siguen el arco de la barra sin deslizarse.",
      "movimiento": "Lleva los codos hacia atrás y acerca el agarre a la parte baja del tronco. Los dorsales y la espalda media tiran mientras los bíceps ayudan a flexionar los codos.",
      "retorno": "Extiende los brazos con control. La barra vuelve a bajar alrededor del pivote y el torso conserva la inclinación sin levantarse para impulsar la carga.",
      "fuente": "https://www.strengthlog.com/t-bar-row/"
    }
  },
  patada_gluteo_polea: {
    "principal": "Glúteos",
    "secundario": "Isquiotibiales, Abdominales",
    "detalle": "El cable sale de la polea baja y llega a la tobillera. La pierna de apoyo y la pelvis se mantienen estables.",
    "pendiente": true,
    "guia": {
      "preparacion": "Coloca la tobillera en la pierna que se mueve, mira hacia la torre y sujeta sus asas. Inclina ligeramente el tronco y reparte el apoyo entre las manos y el pie libre.",
      "agarre": "Sujeta las dos asas verticales. Las manos permanecen a la misma altura durante la patada y el regreso.",
      "movimiento": "Lleva el muslo hacia atrás desde la cadera, con la rodilla ligeramente flexionada. El glúteo mayor extiende la cadera mientras el tronco mantiene su inclinación.",
      "retorno": "Deja avanzar el tobillo controlando la tracción del cable. Detén el regreso antes de que la pierna móvil se cruce con el pie que permanece apoyado.",
      "fuente": "https://www.strengthlog.com/cable-glute-kickback/"
    }
  },
  lenador: {
    "principal": "Oblicuos, Abdominales",
    "secundario": "Deltoides, Glúteos",
    "detalle": "Sigue la manilla desde el hombro próximo a la polea alta hasta la cadera contraria. El pie del lado de la torre pivota.",
    "pendiente": true,
    "guia": {
      "preparacion": "Ubícate de costado junto a una polea alta. Sujeta la manilla con las dos manos, separa los pies y flexiona un poco las rodillas.",
      "agarre": "Sujeta la misma manilla con las manos contiguas. Conserva su separación cuando la manilla pasa por delante del pecho.",
      "movimiento": "Guía las manos en diagonal hacia la cadera opuesta mientras el tórax y la pelvis acompañan el giro. Los oblicuos participan en la rotación. El talón del lado de la torre se libera para permitir el pivote.",
      "retorno": "Devuelve las manos al punto alto controlando la tensión. El pie vuelve a orientarse con la pelvis y las manos conservan el mismo agarre.",
      "fuente": "https://www.bodycraft.com/pdfs/exercise/Functional-Trainer-Extras.pdf"
    }
  },
  curl_inclinado: {
    "principal": "Bíceps",
    "secundario": "Antebrazos",
    "detalle": "Apoyo de la espalda y extensión del brazo en la bajada."
  },
  curl_femoral_acostado: {
    "principal": "Isquiotibiales",
    "secundario": "Gemelos y sóleo",
    "detalle": "Rodillo detrás del tobillo al flexionar la rodilla."
  },
  step_up_mancuernas: {
    "principal": "Cuádriceps, Glúteos",
    "secundario": "Isquiotibiales, Gemelos y sóleo, Abdominales",
    "detalle": "Pie sobre el cajón al transferir el peso."
  },
  jalon_polea: {
    "principal": "Dorsales y espalda media",
    "secundario": "Bíceps, Antebrazos",
    "detalle": "La barra baja delante de la cara. Sigue los codos hasta los costados del tronco.",
    "pendiente": true,
    "guia": {
      "preparacion": "Ajusta el rodillo sobre los muslos y apoya ambos pies. La polea superior queda por delante de la cara.",
      "agarre": "Rodea la barra por fuera de los hombros, con ambas palmas hacia delante.",
      "movimiento": "Baja los codos hacia las costillas mientras acercas la barra a la parte alta del pecho. Mantén la pelvis en el asiento.",
      "retorno": "Alarga los brazos con control mientras el cable recoge la barra.",
      "fuente": "https://www.acefitness.org/resources/everyone/exercise-library/158/seated-lat-pulldown/"
    }
  },
  prensa_horizontal: {
    "principal": "Cuádriceps, Glúteos",
    "secundario": "Aductores",
    "detalle": "La plataforma se desplaza horizontalmente. Fíjate en los talones al acercarse el carro.",
    "pendiente": true,
    "guia": {
      "preparacion": "Esta variante tiene el asiento fijo. Apoya la espalda y la pelvis en el respaldo y coloca ambos pies enteros sobre la plataforma vertical.",
      "agarre": "Toma las asas a los lados del asiento. Las manos permanecen quietas al mover el carro.",
      "movimiento": "Empuja con ambos pies extendiendo rodillas y caderas. Los cuádriceps y glúteos alejan la plataforma por sus guías.",
      "retorno": "Deja que la plataforma se acerque lentamente y detén el descenso donde puedas conservar la pelvis apoyada.",
      "fuente": "https://www.nasm.org/resource-center/exercise-library/leg-press"
    }
  },
  peso_muerto_rumano_smith: {
    "principal": "Isquiotibiales, Glúteos",
    "secundario": "Erectores espinales, Antebrazos",
    "detalle": "La barra baja en vertical junto a los muslos mientras la cadera va hacia atrás.",
    "pendiente": true,
    "guia": {
      "preparacion": "Ubícate frente a la barra de la Smith. Apoya ambos pies y deja una flexión leve en las rodillas.",
      "agarre": "Sujeta la barra con las palmas hacia los muslos y las manos por fuera de las piernas. Conserva largos los brazos.",
      "movimiento": "Lleva la cadera hacia atrás e inclina el tronco desde la cadera. La barra sigue la guía y permanece cerca de los muslos.",
      "retorno": "Extiende las caderas para volver de pie. El tronco se endereza a la vez que sube la barra.",
      "fuente": "https://www.getliftsmith.com/exercises/smith-rdl/"
    }
  },
  pantorrilla_maquina: {
    "principal": "Gemelos y sóleo",
    "secundario": "",
    "detalle": "El antepié sigue sobre el escalón. Los talones y las almohadillas de los hombros se elevan juntos.",
    "pendiente": true,
    "guia": {
      "preparacion": "Coloca la parte delantera de los pies sobre el borde del escalón y los hombros bajo las dos almohadillas. Deja espacio libre para los talones.",
      "agarre": "Sujeta las asas del carro junto a los hombros. Los brazos acompañan el desplazamiento vertical.",
      "movimiento": "Eleva los talones presionando el escalón con los antepiés. Los gemelos y el sóleo extienden los tobillos.",
      "retorno": "Baja los talones de forma controlada. Observa el giro del pie alrededor de su apoyo al invertir el movimiento.",
      "fuente": "https://www.strengthlog.com/standing-calf-raise/"
    }
  },
  remo_polea: {
    "principal": "Dorsales y espalda media",
    "secundario": "Bíceps, Antebrazos",
    "detalle": "El agarre se acerca al abdomen. Los pies permanecen en los apoyos y los codos pasan junto al tronco.",
    "pendiente": true,
    "guia": {
      "preparacion": "Siéntate frente a la polea baja con las rodillas ligeramente flexionadas y ambos pies en los apoyos.",
      "agarre": "Toma las dos empuñaduras del agarre estrecho con las palmas enfrentadas. Conserva el contacto de cada mano durante la vuelta.",
      "movimiento": "Lleva los codos hacia atrás y acerca la manilla a la parte baja de las costillas. La espalda media y los dorsales producen el tirón.",
      "retorno": "Extiende los brazos de manera gradual hasta alcanzar de nuevo el frente sin redondear la espalda.",
      "fuente": "https://www.strengthlog.com/seated-cable-row/"
    }
  },
};

export const figuraDe = id => Object.hasOwn(figuras, id) ? figuras[id] : null;
