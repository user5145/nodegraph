import com.sun.jna.Platform

// The jar: the Kotlin UniFFI generates for the native library, with that library inside it, for
// Kotlin and Java alike. Builds for the platform it runs on.

buildscript {
    repositories { mavenCentral() }
    // JNA's own name for this platform is the folder it looks in for native libraries on the classpath.
    dependencies { classpath("net.java.dev.jna:jna:5.18.1") }
}

plugins {
    kotlin("jvm") version "2.3.21"
    `java-library`
}

version = "0.1.0"

repositories { mavenCentral() }

dependencies {
    api("net.java.dev.jna:jna:5.18.1")

    testImplementation("org.junit.jupiter:junit-jupiter:6.0.3")
    testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}

kotlin { jvmToolchain(25) }

val nativeLibrary: RegularFile = layout.projectDirectory.file("target/release/${System.mapLibraryName("nodegraph_jvm")}")
val generator: RegularFile = layout.projectDirectory.file("uniffi-bindgen/target/release/uniffi-bindgen")

val buildNativeLibrary: TaskProvider<Exec> by tasks.registering(Exec::class) {
    description = "Builds the native library with cargo."
    inputs.files(fileTree("src"), "Cargo.toml", fileTree("../../lib/src"), "../../lib/Cargo.toml")
    outputs.file(nativeLibrary)
    commandLine("cargo", "build", "--release", "--lib")
}

val buildGenerator: TaskProvider<Exec> by tasks.registering(Exec::class) {
    description = "Builds UniFFI's Kotlin generator with cargo."
    inputs.files(fileTree("uniffi-bindgen/src"), "uniffi-bindgen/Cargo.toml")
    outputs.file(generator)
    commandLine("cargo", "build", "--release", "--manifest-path", "uniffi-bindgen/Cargo.toml")
}

val generateKotlin: TaskProvider<Exec> by tasks.registering(Exec::class) {
    description = "Generates the Kotlin for the native library."
    dependsOn(buildNativeLibrary, buildGenerator)
    val out: Provider<Directory> = layout.buildDirectory.dir("generated/uniffi/kotlin")
    inputs.files(nativeLibrary, generator)
    outputs.dir(out)
    commandLine(
        generator.asFile.path, "generate",
        "--library", nativeLibrary.asFile.path,
        "--language", "kotlin",
        "--no-format",
        "--out-dir", out.get().asFile.path,
    )
}

val packageNativeLibrary: TaskProvider<Copy> by tasks.registering(Copy::class) {
    description = "Puts the native library where JNA looks for it on the classpath."
    dependsOn(buildNativeLibrary)
    from(nativeLibrary)
    into(layout.buildDirectory.dir("generated/uniffi/resources/${Platform.RESOURCE_PREFIX}"))
}

kotlin.sourceSets.named("main") { kotlin.srcDir(generateKotlin) }
sourceSets.named("main") { resources.srcDir(layout.buildDirectory.dir("generated/uniffi/resources")) }
tasks.named("processResources") { dependsOn(packageNativeLibrary) }

tasks.test {
    useJUnitPlatform()
    // JNA calls System.load: Java 25 warns about it, and a later Java blocks it, without this.
    jvmArgs("--enable-native-access=ALL-UNNAMED")
}
