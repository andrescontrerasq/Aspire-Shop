# Origen de la lista de ubigeos

`datos.json` se generó a partir de la lista oficial de ubigeos del **Instituto Nacional de Estadística e Informática (INEI)**, publicada en la Plataforma Nacional de Datos Abiertos bajo la licencia [ODbL](http://opendatacommons.org/licenses/odbl/). No se edita a mano.

- Fuente: <https://www.datosabiertos.gob.pe/dataset/ubigeos-c%C3%B3digos-de-ubicaci%C3%B3n-geogr%C3%A1fica-instituto-nacional-de-estad%C3%ADstica-e-inform%C3%A1tica-inei>
- Archivo: `UBIGEO 2022_1891 distritos.xlsx` (versión 2022, publicada en 2023), descargado el 2026-12-25
- sha256 del archivo: `4270794025045dc2a994e16f9b6dd508c3e0019cb26dfab1d339d1ec57d7d77e`

Contenido: 196 provincias y 1891 distritos. Del archivo se toman el código y los nombres, pasados de mayúsculas a nombre propio (`_` pasa a espacio). Los distritos de Lima y Callao y las provincias de Lima usan los nombres de `contratos/esquemas/ubigeos.ts`; el resto queda como lo escribe el INEI, casi siempre sin tildes. Los departamentos salen del contrato.

Los distritos creados después de esa versión no están: hay que volver a generar la lista.
