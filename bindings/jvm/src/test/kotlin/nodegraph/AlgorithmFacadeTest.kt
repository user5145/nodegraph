package nodegraph

import java.security.MessageDigest
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import uniffi.nodegraph.HashStrategy
import uniffi.nodegraph.InputValueDto
import uniffi.nodegraph.JsonException
import uniffi.nodegraph.RunOutcome
import uniffi.nodegraph.Step
import uniffi.nodegraph.ValidationStatus
import uniffi.nodegraph_jvm.AlgorithmFacade
import uniffi.nodegraph_jvm.HostLambda
import uniffi.nodegraph_jvm.LoopLimitException

private const val MAX_LOOP_RUNS = 100L

/** `sum` adds the run variables `a` and `b`; `double` is a host block reading it, with a mock doubling the sum of every value it gets. */
private val sumAndHostBlockJson = resource("sum_and_host_block.json")

/** A repeat loop adding one to its variable `i` each run until it reaches 3; `result` reads its total. */
private val countingLoopJson = resource("counting_loop.json")

private val aAndB = mapOf("a" to InputValueDto.NumberValue(2.0), "b" to InputValueDto.NumberValue(3.0))

private val doubleTheSum = object : HostLambda {
    override fun calculate(inputs: Map<String, InputValueDto>): InputValueDto =
        InputValueDto.NumberValue((inputs.getValue("sum") as InputValueDto.NumberValue).v1 * 2)
}

private fun resource(name: String): String =
    checkNotNull(AlgorithmFacadeTest::class.java.getResource("/$name")) { "no test resource $name" }.readText()

private fun valueOf(outcome: RunOutcome, name: String): Double? =
    ((outcome as? RunOutcome.Completed)?.values?.get(name) as? InputValueDto.NumberValue)?.v1

class AlgorithmFacadeTest {
    @Test
    fun `given the JSON of a sum and a host block, when validated, then it is ok`() {
        // given
        val facade = AlgorithmFacade(MAX_LOOP_RUNS)

        // when
        val status = facade.use { it.validateJson(sumAndHostBlockJson) }

        // then
        assertEquals(ValidationStatus.Ok, status)
    }

    @Test
    fun `given the JSON of a sum and a host block, when run with a Kotlin lambda, then the lambda gets the sum`() {
        // given
        val lambdas = mapOf("double" to doubleTheSum)

        // when
        val outcome = AlgorithmFacade(MAX_LOOP_RUNS).use { it.runJson(sumAndHostBlockJson, aAndB, lambdas, emptyMap(), HashStrategy.OFF, false) }

        // then
        assertEquals(10.0, valueOf(outcome, "double"))
    }

    @Test
    fun `given a lambda that throws, when run, then the run stops with what it threw`() {
        // given
        val failing = object : HostLambda {
            override fun calculate(inputs: Map<String, InputValueDto>): InputValueDto =
                throw IllegalStateException("the weather service timed out")
        }

        // when
        val outcome = AlgorithmFacade(MAX_LOOP_RUNS).use {
            it.runJson(sumAndHostBlockJson, aAndB, mapOf("double" to failing), emptyMap(), HashStrategy.OFF, false)
        }

        // then
        val reason = (outcome as RunOutcome.Stopped).reason
        assertTrue(reason.startsWith("double: its lambda failed:"), reason)
        assertTrue(reason.contains("the weather service timed out"), reason)
    }

    @Test
    fun `given a repeat loop, when run, then its runs are numbered from 1 as longs`() {
        // given
        val facade = AlgorithmFacade(MAX_LOOP_RUNS)

        // when
        val outcome = facade.use { it.runJson(countingLoopJson, emptyMap(), emptyMap(), emptyMap(), HashStrategy.OFF, false) }

        // then
        assertEquals(3.0, valueOf(outcome, "result"))
        val repeat = (outcome as RunOutcome.Completed).steps.filterIsInstance<Step.Repeat>().single()
        assertEquals(listOf(1L, 2L, 3L), repeat.runs.map { it.number })
    }

    @Test
    fun `given JSON missing a field, when validated, then it throws naming the field`() {
        // given
        val withoutPosition = sumAndHostBlockJson.replaceFirst("\"uiPosX\": 0,", "")

        // when
        val error = AlgorithmFacade(MAX_LOOP_RUNS).use { facade ->
            assertThrows<JsonException> { facade.validateJson(withoutPosition) }
        }

        // then
        assertTrue(error.message.orEmpty().contains("missing field `uiPosX`"), error.message)
    }

    @Test
    fun `given a loop limit out of range, when the facade is made, then it throws`() {
        // given
        val limits = listOf(-1L, 4_294_967_296L)

        // when
        val errors = limits.map { limit -> assertThrows<LoopLimitException> { AlgorithmFacade(limit) } }

        // then
        errors.forEach { assertTrue(it.message.orEmpty().startsWith("maxLoopRuns must be from 0 to 4294967295"), it.message) }
    }

    @Test
    fun `given a mocked host block and another SHA-256, when run with CRASH, then the whole run is rejected`() {
        // given
        val otherHash = MessageDigest.getInstance("SHA-256").digest("another module".toByteArray())

        // when
        val outcome = AlgorithmFacade(MAX_LOOP_RUNS).use {
            it.runJson(sumAndHostBlockJson, aAndB, emptyMap(), mapOf("double" to otherHash), HashStrategy.CRASH, true)
        }

        // then
        assertEquals(listOf("double: its Wasm doesn't match the SHA-256 passed for it"), (outcome as RunOutcome.Rejected).problems)
    }
}
