/**
 * The AssemblyScript every lambda is built with (lambda/assemblyscript/): the glue implementing the
 * library's lambda WIT world, which is the compile entry, and the API lambda code imports.
 */
export type LambdaKitSources = {
  glue: string
  api: string
}
